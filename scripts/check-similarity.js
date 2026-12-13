const assert = require('node:assert/strict');
const { analyzeSimilarity } = require('../search-engine/similarity-analysis');
const { publicSources } = require('../search-engine/public-sources');
async function check() {
  const a = 'The hospital introduced hand washing protocols to reduce infections among patients receiving nursing care.';
  const b = 'New hand hygiene procedures were implemented at the hospital to decrease infection rates in patients under nursing supervision.';
  const savedFetch = global.fetch;
  let attempts = 0;
  global.fetch = () => { attempts++; throw Error('Network blocked'); };
  const result = await analyzeSimilarity(a, [
    { id: 1, title: 'Paraphrased nursing passage', text: b },
    { id: 2, title: 'Unrelated astronomy', text: 'Researchers measured the spectral properties of distant stars using observations from a space telescope.' }
  ], {}, { lookup: async () => ({ status: 'disabled', sources: [] }) });
  assert.equal(result.semanticAvailable, true);
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].manuscriptId, 1);
  assert.equal(result.matches[0].evidence[0].type, 'possible_paraphrase');
  assert.equal(attempts, 0);
  global.fetch = savedFetch;
  console.log(JSON.stringify({ localParaphrasePassed: true, unrelatedNotFlagged: true, localNetworkRequests: attempts }));
  if (process.argv.includes('--public')) {
    const external = await publicSources({ title: 'online learning student engagement' });
    assert.equal(external.status, 'checked', 'Public API must return usable abstracts for the live check.');
    const report = await analyzeSimilarity(external.sources[0].text, [], {}, { lookup: async () => external });
    assert.ok(report.matches.some(match => match.sourceType === 'external' && match.evidence.some(e => e.type === 'exact')));
    console.log(JSON.stringify({ publicApiPassed: true, abstractsCompared: report.coverage.externalChecked, exactExternalMatchPassed: true,
      note: 'Synthetic checks and retrieved abstracts demonstrate behavior, not calibrated plagiarism accuracy or full-web coverage.' }));
  }
}
check().catch(error => { console.error(error.message); process.exitCode = 1; });
