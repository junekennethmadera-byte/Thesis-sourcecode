const fs = require('fs');
const path = require('path');
const { backup, directory } = require('./backup-core');
const hours = Number(process.env.BACKUP_INTERVAL_HOURS || 24);
if (!Number.isFinite(hours) || hours < 1) throw new Error('BACKUP_INTERVAL_HOURS must be at least 1.');
// No automatic deletion until the school defines its retention policy.
async function tick() {
  let delay = 60000;
  try {
    let last = 0;
    try { last = Date.parse(JSON.parse(fs.readFileSync(path.join(directory(), 'latest.json'), 'utf8')).completedAt) || 0; } catch {}
    if (Date.now() - last >= hours * 3600000) {
      const result = await backup();
      fs.appendFileSync(path.join(directory(), 'history.jsonl'), JSON.stringify(result) + '\n', { mode: 0o600 });
      console.log(JSON.stringify(result));
    }
  } catch (error) { console.error(JSON.stringify({ status: 'failed', at: new Date().toISOString(), message: error.message })); delay = 900000; }
  setTimeout(tick, delay);
}
console.log(JSON.stringify({ status: 'scheduler_started', intervalHours: hours, missedBackup: 'run on startup', retention: 'keep all' }));
tick();
