const { restore } = require('./backup-core');
if (!process.argv.includes('--confirm-restore')) { console.error('Pass --confirm-restore and set RESTORE_DATABASE_URL to an empty test database.'); process.exitCode = 1; }
else restore(process.argv[2], process.env.RESTORE_DATABASE_URL).then(result => console.log(JSON.stringify(result))).catch(error => { console.error(error.message); process.exitCode = 1; });
