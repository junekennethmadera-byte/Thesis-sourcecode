// Credentials alone must never opt this application into a billable AI service.
function paidServicesEnabled() {
  return process.env.AI_ALLOW_PAID_SERVICES === 'true';
}

function aiProvider() {
  return process.env.AI_PROVIDER === 'openai' && paidServicesEnabled() ? 'openai' : 'local';
}

function externalPlagiarismEnabled() {
  return paidServicesEnabled() && Boolean(process.env.PLAGIARISM_API_URL?.trim());
}

module.exports = { aiProvider, paidServicesEnabled, externalPlagiarismEnabled };
