const test = require('node:test');
const assert = require('node:assert/strict');
// Explicit opt-in in this test process only; every provider call below is mocked.
process.env.AI_PROVIDER = 'openai';
process.env.AI_ALLOW_PAID_SERVICES = 'true';
const { classifyManuscript } = require('../search-engine/classification');

const manuscript = {
  title: 'A digital repository for thesis manuscripts',
  abstract: 'This study develops a web application for storing and retrieving institutional research manuscripts.',
  keywords: 'repository, information retrieval', category: 'CN', authors: 'Private Author', adviser: 'Private Adviser'
};
const classification = { category: 'Computing and Information Technology', tags: ['Digital repositories', 'Information retrieval'], method: 'System development' };
const completed = (result) => ({ status: 'completed', output_text: JSON.stringify(result), output: [] });
const clientFor = (response) => ({ responses: { create: async () => response } });

test('classification uses content, excludes selected department and identities, and does not mutate metadata', async () => {
  const original = structuredClone(manuscript);
  let request;
  const client = { responses: { create: async (body, options) => {
    request = body;
    assert.equal(options.maxRetries, 0);
    assert.equal(options.timeout, 25000);
    return completed(classification);
  } } };
  const result = await classifyManuscript(manuscript, { client });
  assert.equal(result.status, 'classified');
  assert.equal(result.suggestedDepartment, 'CCS');
  assert.equal(result.category, classification.category);
  assert.deepEqual(manuscript, original);
  const input = JSON.parse(request.input[0].content);
  assert.equal(input.category, undefined);
  assert.equal(input.authors, undefined);
  assert.equal(input.adviser, undefined);
  assert.equal(input.title, manuscript.title);
  assert.equal(request.text.format.strict, true);
  assert.equal(request.store, false);
});

test('insufficient content does not call the provider or echo a selected department', async () => {
  const client = { responses: { create: async () => { throw new Error('Must not call provider'); } } };
  const result = await classifyManuscript({ title: 'Thesis', category: 'CCS' }, { client });
  assert.equal(result.status, 'insufficient_input');
  assert.equal(result.category, null);
  assert.deepEqual(result.tags, []);
});

test('missing credentials and provider failures produce honest, sanitized, nonfatal results', async () => {
  assert.equal((await classifyManuscript(manuscript, { client: null })).reason, 'not_configured');
  for (const status of [401, 403, 429, 500]) {
    const client = { responses: { create: async () => { throw Object.assign(new Error('secret-token private manuscript'), { status }); } } };
    const result = await classifyManuscript(manuscript, { client });
    assert.equal(result.status, 'unavailable');
    assert.equal(result.category, null);
    assert.doesNotMatch(JSON.stringify(result), /secret-token|private manuscript/);
  }
  const timeout = { responses: { create: async () => { throw Object.assign(new Error('timeout'), { name: 'APIConnectionTimeoutError' }); } } };
  assert.equal((await classifyManuscript(manuscript, { client: timeout })).reason, 'timeout');
});

test('refused and incomplete responses never become classifications', async () => {
  for (const response of [
    { status: 'incomplete', output_text: JSON.stringify(classification) },
    { status: 'completed', output_text: JSON.stringify(classification), output: [{ content: [{ type: 'refusal' }] }] }
  ]) {
    const result = await classifyManuscript(manuscript, { client: clientFor(response) });
    assert.equal(result.status, 'unavailable');
    assert.equal(result.suggestedDepartment, null);
  }
});

test('malformed results and unsupported categories are rejected before reaching the UI', async () => {
  for (const result of [null, { ...classification, category: 'Medicine' }, { ...classification, tags: 'not an array' },
    { ...classification, tags: [123] }, { ...classification, method: 'Invented method' },
    { ...classification, tags: ['x'.repeat(61)] }, { ...classification, tags: Array(7).fill('tag') }]) {
    assert.equal((await classifyManuscript(manuscript, { client: clientFor(completed(result)) })).status, 'unavailable');
  }
  assert.equal((await classifyManuscript(manuscript, { client: clientFor({ status: 'completed', output_text: '{' }) })).status, 'unavailable');
});

test('unknown discipline stays uncertain; interdisciplinary work is not forced into a department', async () => {
  const uncertain = await classifyManuscript(manuscript, { client: clientFor(completed({ ...classification, category: 'Unclassified' })) });
  assert.equal(uncertain.status, 'uncertain');
  assert.deepEqual(uncertain.tags, []);
  const mixed = await classifyManuscript(manuscript, { client: clientFor(completed({ ...classification, category: 'Interdisciplinary', method: 'Not specified' })) });
  assert.equal(mixed.status, 'classified');
  assert.equal(mixed.suggestedDepartment, null);
  assert.equal(mixed.method, 'Not specified');
});

test('inputs are bounded, tags are deduplicated, and PDF excerpt scope is identified', async () => {
  const client = { responses: { create: async (body) => {
    const input = JSON.parse(body.input[0].content);
    assert.ok(input.abstract.length <= 6000);
    assert.equal(input.excerpt.length, 6000);
    return completed({ ...classification, tags: [' Repository ', 'repository'] });
  } } };
  const result = await classifyManuscript({ ...manuscript, abstract: 'content '.repeat(2000), text: 'PDF research '.repeat(2000) }, { client });
  assert.equal(result.inputScope, 'metadata-and-excerpt');
  assert.equal(result.tags.length, 1);
});
