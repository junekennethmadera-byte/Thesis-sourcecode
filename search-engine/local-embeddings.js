const crypto = require('crypto');
const { MODEL_PROVIDER, modelDirectory, modelFilesAvailable } = require('./local-model-config');

let extractorPromise;
let loaded = false;
let queue = Promise.resolve();
let pending = 0;
let lastFailure = false;
const cache = new Map();

async function getExtractor() {
  if (!modelFilesAvailable()) throw new Error('Local model files missing. Run npm run ai:prepare.');
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers');
      env.allowRemoteModels = false;
      env.allowLocalModels = true;
      env.useBrowserCache = false;
      env.useFSCache = false;
      // Native CPU inference, one session/thread. No CDN, hosted inference, or GPU.
      const extractor = await pipeline('feature-extraction', modelDirectory(), {
        local_files_only: true, device: 'cpu', dtype: 'q8',
        session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 }
      });
      loaded = true;
      return extractor;
    })().catch((error) => { extractorPromise = null; throw error; });
  }
  return extractorPromise;
}

// Sample bounded chunks across a document; avoid silently embedding only its first sentence.
function textChunks(value) {
  const words = String(value || '').slice(0, 100000).trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += 100) chunks.push(words.slice(i, i + 100).join(' '));
  if (chunks.length <= 12) return chunks;
  return Array.from({ length: 12 }, (_, i) => chunks[Math.round(i * (chunks.length - 1) / 11)]);
}

async function localEmbedding(value) {
  const chunks = textChunks(value);
  if (!chunks.length) return null;
  const key = crypto.createHash('sha256').update(chunks.join('\n')).digest('hex');
  if (cache.has(key)) return [...cache.get(key)];
  if (pending >= 32) throw new Error('Local AI is busy; retry shortly.');
  pending += 1;
  const task = queue.then(async () => {
    if (cache.has(key)) return [...cache.get(key)];
    const extractor = await getExtractor();
    const vector = new Array(384).fill(0);
    for (const chunk of chunks) {
      const output = await extractor(chunk, { pooling: 'mean', normalize: true, truncation: true, max_length: 256 });
      if (output.data.length !== 384) throw new Error('Unexpected local embedding dimensions.');
      for (let i = 0; i < vector.length; i += 1) vector[i] += output.data[i];
    }
    const length = Math.hypot(...vector);
    if (!length || !vector.every(Number.isFinite)) throw new Error('Invalid local embedding.');
    const normalized = vector.map((number) => number / length);
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(key, normalized);
    lastFailure = false;
    return [...normalized];
  });
  queue = task.catch(() => {});
  try { return await task; } catch (error) { lastFailure = true; throw error; }
  finally { pending -= 1; }
}

function localModelStatus() {
  return { provider: MODEL_PROVIDER, modelFilesAvailable: modelFilesAvailable(), loaded, lastFailure, pending };
}

module.exports = { localEmbedding, textChunks, localModelStatus };
