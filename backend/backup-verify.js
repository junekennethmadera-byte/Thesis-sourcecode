const { verify, directory } = require('./backup-core');
const fs = require('fs');
const path = require('path');
async function main() {
  const file = process.argv[2] || path.join(directory(), JSON.parse(fs.readFileSync(path.join(directory(), 'latest.json'), 'utf8')).file);
  console.log(JSON.stringify(await verify(file)));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
