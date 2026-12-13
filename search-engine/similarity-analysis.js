const { localEmbedding } = require('./local-embeddings');
const { publicSources } = require('./public-sources');
const { reportPlagiarism } = require('./plagiarism');
const normalize = value => String(value || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
function segments(value, limit) {
  const parts = String(value || '').slice(0, 100000).split(/\n\s*\n|(?<=[.!?])\s+/).flatMap(part => {
    const words = part.trim().split(/\s+/);
    return Array.from({ length: Math.ceil(words.length / 80) }, (_, i) => words.slice(i * 80, (i + 1) * 80).join(' '));
  }).filter(text => normalize(text).split(' ').length >= 8).map((text, index) => ({ text, section: index + 1, words: normalize(text).split(' ').length }));
  const selected = parts.length <= limit ? parts : Array.from({ length: limit }, (_, i) => parts[Math.round(i * (parts.length - 1) / (limit - 1))]);
  return { selected, total: parts.length, truncated: String(value || '').length > 100000 || parts.length > limit };
}
function cosine(a, b) { return a.reduce((sum, n, i) => sum + n * b[i], 0); }
async function analyzeSimilarity(sourceText, candidates, metadata = {}, options = {}) {
  const source = segments(sourceText, 12);
  const base = { provider: 'local-passage-comparison', status: 'insufficient_input', similarity: null, originality: null,
    checkedDocuments: 0, matches: [], sections: [], risk: 'not_assessed',
    scoreMeaning: 'Percentage of sampled text flagged for review, not a plagiarism verdict.',
    coverage: { sourceSections: source.total, checkedSections: source.selected.length, sourceTruncated: source.truncated,
      internalAvailable: candidates.length, internalChecked: 0, externalChecked: 0, externalStatus: 'not_checked',
      externalScope: 'Up to six public abstracts returned by Crossref. No full-web or paywalled full-text scan.' } };
  if (!source.selected.length) return base;
  const external = await (options.lookup || publicSources)(metadata);
  base.coverage.externalStatus = external.status;
  const ranked = reportPlagiarism(sourceText, candidates).matches;
  const scores = new Map(ranked.map(item => [String(item.manuscriptId), item.score]));
  const selected = [...candidates].sort((a, b) => (scores.get(String(b.id)) || 0) - (scores.get(String(a.id)) || 0)).slice(0, 8);
  const documents = [...selected.map(item => ({ ...item, sourceType: 'internal' })), ...external.sources]
    .map(item => ({ ...item, passages: segments(item.text, 4) })).filter(item => item.passages.selected.length);
  base.coverage.internalChecked = documents.filter(item => item.sourceType === 'internal').length;
  base.coverage.externalChecked = documents.filter(item => item.sourceType === 'external').length;
  base.checkedDocuments = documents.length;
  if (!documents.length) return { ...base, status: 'no_sources' };
  const embed = options.embed || localEmbedding;
  let semanticAvailable = true;
  let sourceVectors;
  try {
    sourceVectors = [];
    for (const passage of source.selected) sourceVectors.push(await embed(passage.text));
    for (const document of documents) {
      document.vectors = [];
      for (const passage of document.passages.selected) document.vectors.push(await embed(passage.text));
    }
  } catch { semanticAvailable = false; }
  const matches = new Map();
  const sections = source.selected.map((passage, index) => {
    let best = null;
    for (const document of documents) for (let j = 0; j < document.passages.selected.length; j++) {
      const other = document.passages.selected[j];
      const exact = normalize(other.text).includes(normalize(passage.text));
      const similarity = exact ? 1 : semanticAvailable ? Math.max(0, Math.min(1, cosine(sourceVectors[index], document.vectors[j]))) : 0;
      if ((exact || similarity >= 0.78) && (!best || similarity > best.similarity)) best = { document, other, similarity, type: exact ? 'exact' : 'possible_paraphrase' };
    }
    if (best) {
      const id = `${best.document.sourceType}:${best.document.id}`;
      if (!matches.has(id)) matches.set(id, { manuscriptId: best.document.sourceType === 'internal' ? best.document.id : null,
        title: best.document.title, category: best.document.category, sourceType: best.document.sourceType, url: best.document.url || null,
        score: 0, matchedWords: 0, matchedPhrases: [], evidence: [] });
      const match = matches.get(id);
      match.score = Math.max(match.score, Math.round(best.similarity * 100));
      match.matchedWords += passage.words;
      match.evidence.push({ section: passage.section, type: best.type, similarity: Math.round(best.similarity * 100),
        submittedExcerpt: passage.text.slice(0, 240), sourceExcerpt: best.other.text.slice(0, 240) });
    }
    return { section: passage.section, score: best ? Math.round(best.similarity * 100) : 0, flagged: Boolean(best),
      words: passage.words, excerpt: passage.text.slice(0, 240), matchType: best?.type || null };
  });
  const totalWords = sections.reduce((sum, section) => sum + section.words, 0);
  const flaggedWords = sections.filter(section => section.flagged).reduce((sum, section) => sum + section.words, 0);
  const similarity = Math.round(flaggedWords / totalWords * 100);
  return { ...base, status: semanticAvailable ? 'completed' : 'partial', similarity, originality: 100 - similarity,
    semanticAvailable, risk: similarity >= 40 ? 'high' : similarity >= 20 ? 'medium' : 'low',
    matches: [...matches.values()].sort((a, b) => b.score - a.score), sections,
    coverage: { ...base.coverage, candidatePassagesSampled: documents.some(item => item.passages.truncated) } };
}
module.exports = { analyzeSimilarity, segments };
