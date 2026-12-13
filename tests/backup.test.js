const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { encrypt, decrypted, restore } = require('../backend/backup-core');
test('backup encryption roundtrip rejects wrong keys and tampered archives before using plaintext', async () => {
  const previous = process.env.BACKUP_ENCRYPTION_KEY;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'edata-encryption-test-'));
  const raw = path.join(folder, 'test.dump'), encrypted = path.join(folder, 'test.enc');
  const payload = Buffer.from('Synthetic test manuscript bytes');
  try {
    process.env.BACKUP_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    const correctKey = process.env.BACKUP_ENCRYPTION_KEY;
    fs.writeFileSync(raw, payload);
    await encrypt(raw, encrypted);
    assert.equal(fs.readFileSync(encrypted).includes(payload), false);
    await decrypted(encrypted, async file => assert.deepEqual(fs.readFileSync(file), payload));
    let invoked = false;
    process.env.BACKUP_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    await assert.rejects(decrypted(encrypted, () => { invoked = true; }));
    process.env.BACKUP_ENCRYPTION_KEY = correctKey;
    const bytes = fs.readFileSync(encrypted); bytes[bytes.length - 1] ^= 1; fs.writeFileSync(encrypted, bytes);
    await assert.rejects(decrypted(encrypted, () => { invoked = true; }));
    assert.equal(invoked, false);
  } finally {
    if (previous === undefined) delete process.env.BACKUP_ENCRYPTION_KEY; else process.env.BACKUP_ENCRYPTION_KEY = previous;
    for (const file of [raw, encrypted]) if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(folder);
  }
});
test('restore rejects the live database before invoking PostgreSQL tools', async () => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://user:password@db/live';
  try { await assert.rejects(restore('unused.enc', 'postgresql://user:password@localhost/live'), /different database name/); }
  finally { if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous; }
});
