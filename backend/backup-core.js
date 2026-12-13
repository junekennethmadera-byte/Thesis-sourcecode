const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');
const { promisify } = require('util');
const execFile = promisify(require('child_process').execFile);
try { require('dotenv').config(); } catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
const HEADER = Buffer.from('EDATA-BACKUP-V1\n');
function key() {
  if (!/^[a-f0-9]{64}$/i.test(process.env.BACKUP_ENCRYPTION_KEY || '')) throw new Error('Configure a 64-character hexadecimal BACKUP_ENCRYPTION_KEY.');
  return Buffer.from(process.env.BACKUP_ENCRYPTION_KEY, 'hex');
}
function connection(value) {
  if (!value) throw new Error('Database connection is required.');
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Invalid PostgreSQL connection.');
  return { ...process.env, PGHOST: url.hostname, PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)), PGCONNECT_TIMEOUT: '15',
    ...(url.searchParams.has('sslmode') ? { PGSSLMODE: url.searchParams.get('sslmode') } : {}) };
}
async function pg(command, args, url = process.env.DATABASE_URL) {
  try { return await execFile(process.env[`${command.toUpperCase()}_PATH`] || command, args,
    { env: connection(url), windowsHide: true, timeout: 1800000, maxBuffer: 8 * 1024 * 1024 }); }
  catch (error) { throw new Error(`${command} failed (${error.code || 'error'}). Check connectivity, permissions, client version and disk space.`); }
}
async function hashFile(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
async function encrypt(input, output) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  fs.writeFileSync(output, Buffer.concat([HEADER, iv]), { flag: 'wx', mode: 0o600 });
  await pipeline(fs.createReadStream(input), cipher, fs.createWriteStream(output, { flags: 'a' }));
  fs.appendFileSync(output, cipher.getAuthTag());
}
async function decrypted(file, action) {
  const size = fs.statSync(file).size;
  if (size <= HEADER.length + 28) throw new Error('Truncated encrypted backup.');
  const fd = fs.openSync(file, 'r');
  const prefix = Buffer.alloc(HEADER.length + 12), tag = Buffer.alloc(16);
  try { fs.readSync(fd, prefix, 0, prefix.length, 0); fs.readSync(fd, tag, 0, 16, size - 16); }
  finally { fs.closeSync(fd); }
  if (!prefix.subarray(0, HEADER.length).equals(HEADER)) throw new Error('Unsupported backup format.');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'edata-backup-'));
  fs.chmodSync(directory, 0o700);
  const dump = path.join(directory, 'archive.dump');
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), prefix.subarray(HEADER.length));
    decipher.setAuthTag(tag);
    await pipeline(fs.createReadStream(file, { start: prefix.length, end: size - 17 }), decipher,
      fs.createWriteStream(dump, { mode: 0o600, flags: 'wx' }));
    // Only expose the dump to PostgreSQL after GCM authentication has succeeded.
    return await action(dump);
  } finally { if (fs.existsSync(dump)) fs.unlinkSync(dump); fs.rmdirSync(directory); }
}
async function verify(file) {
  return decrypted(file, async (dump) => {
    await pg('pg_restore', ['--list', dump]);
    return { status: 'verified', archiveBytes: fs.statSync(dump).size };
  });
}
function directory() { return path.resolve(process.env.BACKUP_DIR || path.join(__dirname, '..', 'backups')); }
async function backup() {
  key(); connection(process.env.DATABASE_URL);
  const folder = directory(); fs.mkdirSync(folder, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(folder, `edata-${stamp}-${crypto.randomBytes(4).toString('hex')}.dump.enc`);
  const partial = `${file}.partial`;
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'edata-backup-'));
  fs.chmodSync(temporary, 0o700);
  const raw = path.join(temporary, 'archive.dump');
  try {
    await pg('pg_dump', ['--format=custom', '--file', raw]);
    await encrypt(raw, partial);
    await verify(partial);
    fs.renameSync(partial, file);
    const result = { status: 'completed', completedAt: new Date().toISOString(), file: path.basename(file),
      size: fs.statSync(file).size, checksum: await hashFile(file), verified: true };
    fs.writeFileSync(`${file}.json`, JSON.stringify(result, null, 2), { mode: 0o600 });
    if (process.env.BACKUP_COPY_DIR) {
      const copyDir = path.resolve(process.env.BACKUP_COPY_DIR);
      if (copyDir === folder) throw new Error('BACKUP_COPY_DIR must differ from BACKUP_DIR.');
      fs.mkdirSync(copyDir, { recursive: true });
      const copy = path.join(copyDir, path.basename(file));
      fs.copyFileSync(file, `${copy}.partial`, fs.constants.COPYFILE_EXCL);
      if (await hashFile(`${copy}.partial`) !== result.checksum) throw new Error('Secondary backup checksum mismatch.');
      fs.renameSync(`${copy}.partial`, copy);
      result.secondaryCopyVerified = true;
      fs.writeFileSync(`${copy}.json`, JSON.stringify(result, null, 2), { mode: 0o600 });
    }
    fs.writeFileSync(path.join(folder, 'latest.json.tmp'), JSON.stringify(result, null, 2), { mode: 0o600 });
    fs.renameSync(path.join(folder, 'latest.json.tmp'), path.join(folder, 'latest.json'));
    return result;
  } finally {
    for (const candidate of [raw, partial]) if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
    fs.rmdirSync(temporary);
  }
}
async function restore(file, target) {
  const destination = connection(target), source = connection(process.env.DATABASE_URL);
  if (destination.PGDATABASE === source.PGDATABASE) throw new Error('Restore target must have a different database name from the live database.');
  const { stdout } = await pg('psql', ['-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c',
    "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND c.relkind IN ('r','p','v','m','S','f')"], target);
  if (stdout.trim() !== '0') throw new Error('Restore target is not empty. No restore was performed.');
  return decrypted(file, async (dump) => {
    await pg('pg_restore', ['--exit-on-error', '--single-transaction', '--no-owner', '--no-privileges', '--dbname', destination.PGDATABASE, dump], target);
    return { status: 'restored', database: destination.PGDATABASE, archiveBytes: fs.statSync(dump).size };
  });
}
module.exports = { backup, verify, restore, encrypt, decrypted, hashFile, directory, pg, connection };
