const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeSimilarity, segments } = require('../search-engine/similarity-analysis');
const { publicSources } = require('../search-engine/public-sources');
const source = 'The hospital introduced hand washing protocols to reduce infections among patients receiving nursing care.';
const none = async () => ({ status: 'disabled', sources: [] });
test('no comparable sources never produces a 100 percent originality claim', async () => {
  const result = await analyzeSimilarity(source, [], {}, { lookup: none });
  assert.equal(result.status, 'no_sources');
  assert.equal(result.originality, null);
  assert.equal(result.similarity, null);
  assert.deepEqual(result.sections, []);
});
test('exact matches remain explainable when the local model is unavailable', async () => {
  const result = await analyzeSimilarity(source, [{ id: 1, title: 'Prior work', text: source }], {}, {
    lookup: none, embed: async () => { throw Error('model missing'); }
  });
  assert.equal(result.status, 'partial');
  assert.equal(result.semanticAvailable, false);
  assert.equal(result.similarity, 100);
  assert.equal(result.matches[0].evidence[0].type, 'exact');
  assert.equal(result.sections[0].score, 100);
});
test('semantic evidence has source attribution and unrelated passages are not flagged', async () => {
  const external = { id: '10.1234/test', title: 'Public source', text: 'Hospital staff adopted new hand hygiene measures to prevent infection among patients.', sourceType: 'external', url: 'https://doi.org/10.1234/test' };
  const result = await analyzeSimilarity(source, [{ id: 1, title: 'Unrelated', text: 'Business accounting policies determine financial reporting for small enterprises in regional markets.' }], {}, {
    lookup: async () => ({ status: 'checked', sources: [external] }),
    embed: async text => text.startsWith('Business') ? [0, 1] : [1, 0]
  });
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].sourceType, 'external');
  assert.equal(result.matches[0].evidence[0].type, 'possible_paraphrase');
  assert.equal(result.coverage.externalChecked, 1);
});
test('failed external lookup stays visible and is not treated as a completed external scan', async () => {
  const result = await analyzeSimilarity(source, [], {}, { lookup: async () => ({ status: 'unavailable', sources: [] }) });
  assert.equal(result.coverage.externalStatus, 'unavailable');
  assert.equal(result.originality, null);
});
test('public lookup sends only bounded title and keywords and uses no paid credentials', async () => {
  let requested;
  const result = await publicSources({ title: 'Nursing outcomes', keywords: 'infection', abstract: 'PRIVATE ABSTRACT', text: 'PRIVATE MANUSCRIPT' }, async (url, options) => {
    requested = String(url);
    assert.equal(options.body, undefined);
    assert.equal(options.headers.Authorization, undefined);
    return { ok: true, text: async () => JSON.stringify({ message: { items: [{ DOI: '10.1234/test', title: ['A study'], abstract: `<p>${source}</p>` }] } }) };
  });
  assert.doesNotMatch(requested, /PRIVATE/);
  assert.equal(result.sources.length, 1);
  assert.equal(result.sources[0].text, source);
  const failed = await publicSources({ title: 'Nursing outcomes' }, async () => { throw Error('offline'); });
  assert.equal(failed.status, 'unavailable');
});
test('sampling bounds long documents and reports incomplete coverage', () => {
  const result = segments(Array(40).fill(source).join('\n\n'), 12);
  assert.equal(result.total, 40);
  assert.equal(result.selected.length, 12);
  assert.equal(result.selected.at(-1).section, 40);
  assert.equal(result.truncated, true);
});
