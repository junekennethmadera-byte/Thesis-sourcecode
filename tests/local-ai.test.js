const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { aiProvider, paidServicesEnabled } = require('../search-engine/ai-policy');
const { MODEL_PROVIDER } = require('../search-engine/local-model-config');
const { textChunks } = require('../search-engine/local-embeddings');
const { scoreDocument, createEmbedding } = require('../search-engine');
const { classifyManuscript } = require('../search-engine/classification');
const { checkExternalPlagiarism } = require('../search-engine/plagiarism');

test('credentials and an OpenAI preference cannot enable paid requests without explicit opt-in', async () => {
  const keys = ['AI_PROVIDER', 'AI_ALLOW_PAID_SERVICES', 'OPENAI_API_KEY', 'PLAGIARISM_API_URL', 'LOCAL_AI_MODEL_DIR', 'NODE_ENV'];
  const before = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const originalFetch = global.fetch;
  let calls = 0;
  global.fetch = async () => { calls++; throw new Error('Network forbidden'); };
  try {
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'test-key-must-never-be-used';
    process.env.PLAGIARISM_API_URL = 'https://example.invalid/billable';
    process.env.LOCAL_AI_MODEL_DIR = path.join(__dirname, 'missing-model-fixture');
    process.env.NODE_ENV = 'production';
    for (const flag of [undefined, 'false', 'TRUE', '1']) {
      if (flag === undefined) delete process.env.AI_ALLOW_PAID_SERVICES;
      else process.env.AI_ALLOW_PAID_SERVICES = flag;
      assert.equal(aiProvider(), 'local');
      assert.equal(paidServicesEnabled(), false);
      assert.equal(await checkExternalPlagiarism('Private manuscript'), null);
      assert.equal(await createEmbedding('Sample research text'), null);
      const result = await classifyManuscript({ title: 'Research about digital repositories', abstract: 'This study develops a web application to organize research manuscripts.' });
      assert.equal(result.reason, 'local_unavailable');
    }
    assert.equal(calls, 0);
    process.env.AI_ALLOW_PAID_SERVICES = 'true';
    assert.equal(aiProvider(), 'openai');
    process.env.AI_PROVIDER = 'local';
    assert.equal(aiProvider(), 'local');
  } finally {
    global.fetch = originalFetch;
    for (const key of keys) if (before[key] === undefined) delete process.env[key]; else process.env[key] = before[key];
  }
});

test('provider or dimension mismatch falls back to word matching for legacy indexed rows', async () => {
  process.env.AI_PROVIDER = 'local';
  process.env.AI_ALLOW_PAID_SERVICES = 'false';
  const manuscript = { title: 'Repository', abstract: 'Digital research archive' };
  const indexed = { searchableText: 'digital research archive', tokenVector: { digital: 1, research: 1, archive: 1 }, embedding: [1, 0], embeddingProvider: 'openai' };
  const lexical = await scoreDocument('research archive', manuscript, indexed);
  assert.ok(lexical > 0);
  assert.equal(await scoreDocument('research archive', manuscript, indexed, [0, 1]), lexical);
  assert.equal(await scoreDocument('research archive', manuscript, { ...indexed, embeddingProvider: MODEL_PROVIDER }, [0, 1, 0]), lexical);
  assert.equal(await scoreDocument('unknown phrase', manuscript, { ...indexed, embeddingProvider: MODEL_PROVIDER }, [1, 0]), 70);
  assert.equal(await scoreDocument('unknown phrase', manuscript, { ...indexed, embeddingProvider: MODEL_PROVIDER }, [-1, 0]), 0);
});

test('long manuscripts have bounded sampling from both beginning and end', () => {
  const chunks = textChunks(`beginning ${'research '.repeat(3000)} ending`);
  assert.equal(chunks.length, 12);
  assert.match(chunks[0], /^beginning/);
  assert.match(chunks.at(-1), /ending$/);
  assert.deepEqual(textChunks('   '), []);
});
