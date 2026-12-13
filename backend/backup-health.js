const fs = require('fs');
const path = require('path');
const { directory } = require('./backup-core');
try {
  const latest = JSON.parse(fs.readFileSync(path.join(directory(), 'latest.json'), 'utf8'));
  const maximumAge = (Number(process.env.BACKUP_INTERVAL_HOURS || 24) + 6) * 3600000;
  if (!latest.verified || (process.env.BACKUP_COPY_DIR && !latest.secondaryCopyVerified)
    || !fs.existsSync(path.join(directory(), latest.file))
    || !Number.isFinite(Date.parse(latest.completedAt)) || Date.now() - Date.parse(latest.completedAt) > maximumAge) process.exitCode = 1;
} catch { process.exitCode = 1; }
