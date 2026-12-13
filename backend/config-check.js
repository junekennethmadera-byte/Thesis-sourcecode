require('dotenv').config();
const { aiStatus } = require('../search-engine/ai-status');
const { externalPlagiarismEnabled } = require('../search-engine/ai-policy');
const ai = aiStatus();

const checks = {
  environment: process.env.NODE_ENV || 'development',
  database: Boolean(process.env.DATABASE_URL),
  jwt: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= (process.env.NODE_ENV === 'production' ? 64 : 32)),
  neuralEmbeddings: ai.embeddingsConfigured,
  malwareScan: Boolean(process.env.CLAMSCAN_PATH),
  externalPlagiarism: externalPlagiarismEnabled(),
  passwordResetDelivery: Boolean(process.env.PASSWORD_RESET_WEBHOOK_URL),
  backupEncryption: /^[a-f0-9]{64}$/i.test(String(process.env.BACKUP_ENCRYPTION_KEY || '')),
  demoSeedingDisabled: process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO_ACCOUNTS !== 'true'
};
const required = ['database', 'jwt'];
const missingRequired = required.filter((key) => !checks[key]);
const productionReady = process.env.NODE_ENV === 'production'
  && missingRequired.length === 0
  && checks.neuralEmbeddings
  && checks.malwareScan
  && (process.env.EXTERNAL_PLAGIARISM_REQUIRED !== 'true' || checks.externalPlagiarism)
  && checks.passwordResetDelivery
  && checks.backupEncryption
  && checks.demoSeedingDisabled;
console.log(JSON.stringify({ checks, ai, missingRequired, productionReady,
  note: 'Configuration checks do not prove model accuracy or external provider access. Local inference can be verified with npm run ai:check.' }, null, 2));
if (missingRequired.length || (process.env.NODE_ENV === 'production' && !productionReady)) process.exitCode = 1;
