const { aiProvider, paidServicesEnabled, externalPlagiarismEnabled } = require('./ai-policy');
const { modelFilesAvailable } = require('./local-model-config');
const { localEmbedding, localModelStatus } = require('./local-embeddings');

function aiStatus() {
  const provider = aiProvider();
  return {
    provider, paidServicesEnabled: paidServicesEnabled(),
    embeddingsConfigured: provider === 'local' ? modelFilesAvailable() : Boolean(process.env.OPENAI_API_KEY),
    externalPlagiarism: externalPlagiarismEnabled(),
    ...(provider === 'local' ? { local: localModelStatus() } : {})
  };
}

async function verifyLocalAI() {
  if (aiProvider() !== 'local') return { ...aiStatus(), inferenceVerified: false };
  try {
    const vector = await localEmbedding('Local model readiness check.');
    return { ...aiStatus(), inferenceVerified: vector?.length === 384 };
  } catch { return { ...aiStatus(), inferenceVerified: false }; }
}

module.exports = { aiStatus, verifyLocalAI };
