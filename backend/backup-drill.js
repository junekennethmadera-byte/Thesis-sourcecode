const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { backup, restore, pg, directory, connection } = require('./backup-core');

async function fingerprints(url) {
  const { stdout } = await pg('psql', ['-XAt', '-v', 'ON_ERROR_STOP=1', '-c',
    "SELECT quote_ident(schemaname)||'.'||quote_ident(tablename) FROM pg_tables WHERE schemaname='public' ORDER BY tablename"], url);
  const result = {};
  for (const table of stdout.trim().split('\n').filter(Boolean)) {
    const rows = await pg('psql', ['-XAt', '-v', 'ON_ERROR_STOP=1', '-c',
      `SELECT count(*) || ':' || md5(coalesce(string_agg(row_hash, '' ORDER BY row_hash),'')) FROM (SELECT md5(row_to_json(t)::text) AS row_hash FROM ${table} t) h`], url);
    result[table] = rows.stdout.trim();
  }
  return result;
}
async function drill() {
  const source = process.env.DATABASE_URL;
  const name = `edata_restore_test_${crypto.randomBytes(6).toString('hex')}`;
  const target = new URL(source); target.pathname = `/${name}`;
  const before = await fingerprints(source);
  const archive = await backup();
  let created = false;
  try {
    // Only this freshly generated database is ever created or removed by the drill.
    await pg('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-c', `CREATE DATABASE "${name}" TEMPLATE template0`]);
    created = true;
    await restore(path.join(directory(), archive.file), target.toString());
    const restored = await fingerprints(target.toString());
    const after = await fingerprints(source);
    if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('Live data changed during the drill. Rerun during an idle period to compare a stable snapshot.');
    if (JSON.stringify(restored) !== JSON.stringify(after)) throw new Error('Restored table counts or content fingerprints differ.');
    const report = { status: 'passed', completedAt: new Date().toISOString(), archive: archive.file,
      encryptedChecksum: archive.checksum, secondaryCopyVerified: archive.secondaryCopyVerified === true,
      tablesVerified: Object.keys(restored).length, rowCounts: Object.fromEntries(Object.entries(restored).map(([table, value]) => [table, Number(value.split(':')[0])])),
      contentFingerprintsMatch: true, liveDatabaseUnchanged: true, isolatedRestoreTarget: name };
    fs.writeFileSync(path.join(directory(), 'restore-drill.json'), JSON.stringify(report, null, 2), { mode: 0o600 });
    console.log(JSON.stringify(report, null, 2));
  } finally { if (created) await pg('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-c', `DROP DATABASE "${name}"`]); }
}
drill().catch(error => { console.error(error.message); process.exitCode = 1; });
