const taxonomy = require('./classification-taxonomy');
const { localEmbedding } = require('./local-embeddings');
const { MODEL_PROVIDER } = require('./local-model-config');
let referencesPromise;

function similarity(a, b) { return a.reduce((sum, value, i) => sum + value * b[i], 0); }

function topicTags(input) {
  const text = `${input.title} ${input.abstract} ${input.keywords}`.toLowerCase();
  const keywords = input.keywords.split(/[,;\n]/).map((tag) => tag.trim()).filter((tag) => tag.length >= 3 && tag.length <= 60);
  const topics = ['software development', 'software application', 'web application', 'thesis repository', 'digital repository', 'information retrieval', 'machine learning',
    'artificial intelligence', 'cybersecurity', 'database management', 'online learning', 'academic achievement', 'teaching strategies',
    'reading comprehension', 'financial literacy', 'consumer behavior', 'customer satisfaction', 'entrepreneurship', 'accounting',
    'crime prevention', 'law enforcement', 'community policing', 'nursing care', 'patient outcomes', 'public health', 'mental health'];
  return [...new Map([...keywords, ...topics.filter((topic) => text.includes(topic))].map((tag) => [tag.toLowerCase(), tag])).values()].slice(0, 6);
}

function explicitMethod(input) {
  const text = `${input.title} ${input.abstract} ${input.excerpt}`;
  const matches = [
    ['Mixed methods', /\bmixed[ -]methods?(?:\s+(?:research|study|design|approach))?\b/i],
    ['Quantitative', /\bquantitative\s+(?:research|study|design|approach|methodology)\b/i],
    ['Qualitative', /\bqualitative\s+(?:research|study|design|approach|methodology)\b/i],
    ['System development', /\b(?:system development|design science)\s+(?:methodology|method|approach|research)\b/i]
  ].filter(([, pattern]) => pattern.test(text)).map(([method]) => method);
  return matches.length === 1 ? matches[0] : 'Not specified';
}

async function classifyLocally(input, inputScope) {
  if (!referencesPromise) referencesPromise = Promise.all(taxonomy.map((entry) => localEmbedding(entry.description)))
    .catch((error) => { referencesPromise = null; throw error; });
  const references = await referencesPromise;
  const vector = await localEmbedding([input.title, input.abstract, input.keywords, input.excerpt].filter(Boolean).join('\n'));
  const ranked = taxonomy.map((entry, i) => ({ ...entry, similarity: similarity(vector, references[i]) }))
    .sort((a, b) => b.similarity - a.similarity);
  const [best, runnerUp] = ranked;
  const uncertain = best.similarity < 0.30 || best.similarity - runnerUp.similarity < 0.04;
  return {
    status: uncertain ? 'uncertain' : 'classified',
    category: uncertain ? null : best.category, suggestedDepartment: uncertain ? null : best.department,
    tags: uncertain ? [] : topicTags(input), method: uncertain ? null : explicitMethod(input),
    provider: MODEL_PROVIDER, model: 'all-MiniLM-L6-v2 (q8)', inputScope,
    basis: 'Similarity to faculty-reviewable category descriptions',
    message: uncertain
      ? 'The content does not clearly match one research category. Please review the category manually.'
      : 'Suggested from manuscript content and category descriptions. Please review; your selected department has not changed.'
  };
}

module.exports = { classifyLocally };
