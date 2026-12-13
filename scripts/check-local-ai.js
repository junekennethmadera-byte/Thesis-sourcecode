require('dotenv').config();
const assert = require('node:assert/strict');
const { aiStatus, verifyLocalAI } = require('../search-engine/ai-status');
const { classifyManuscript } = require('../search-engine/classification');
const { createEmbedding, scoreDocument } = require('../search-engine');
const { MODEL_PROVIDER } = require('../search-engine/local-model-config');
const http = require('http');
const https = require('https');

async function check() {
  const configuration = aiStatus();
  assert.equal(configuration.provider, 'local', 'Select AI_PROVIDER=local first.');
  assert.equal(configuration.paidServicesEnabled, false, 'Set AI_ALLOW_PAID_SERVICES=false first.');
  let networkAttempts = 0;
  const blocked = () => { networkAttempts++; throw new Error('Offline verification blocked a network request.'); };
  global.fetch = blocked;
  http.request = http.get = https.request = https.get = blocked;
  const started = performance.now();
  assert.equal((await verifyLocalAI()).inferenceVerified, true, 'Prepare the local model using npm run ai:prepare.');
  const query = await createEmbedding('online learning');
  const related = await createEmbedding('Students attend remote classes through a virtual classroom.');
  const unrelated = await createEmbedding('A study of financial reporting and tax compliance among businesses.');
  assert.equal(query.length, 384);
  const rank = (embedding) => scoreDocument('online learning', {}, { embedding, embeddingProvider: MODEL_PROVIDER }, query);
  assert.ok(await rank(related) > await rank(unrelated), 'Semantic relevance check failed.');
  const cases = [
    ['CCS', 'Web-based Thesis Repository', 'This study develops a software application to store, search and manage research manuscripts in a PostgreSQL database.'],
    ['CED', 'Reading Comprehension and Teaching Strategies', 'This quantitative study evaluates how classroom teaching strategies affect reading comprehension and academic achievement among students.'],
    ['CBAA', 'Financial Literacy of Small Business Owners', 'This study examines accounting practices and financial literacy among entrepreneurs and small business owners.'],
    ['CCJE', 'Community Policing and Crime Prevention', 'This study examines how community policing and law enforcement reduce crime and improve public safety.'],
    ['CN', 'Nursing Care and Patient Outcomes', 'This study investigates nursing care practices and patient outcomes in hospitals.']
  ];
  for (const [expected, title, abstract] of cases) {
    const input = { title, abstract, category: 'Different selected department' };
    const result = await classifyManuscript(input);
    assert.equal(result.status, 'classified', title);
    assert.equal(result.suggestedDepartment, expected, title);
    assert.equal(input.category, 'Different selected department');
  }
  const uncertain = await classifyManuscript({ title: 'Something about research', abstract: 'This is a study about a topic and its various aspects and factors.' });
  assert.equal(uncertain.status, 'uncertain');
  assert.equal(networkAttempts, 0);
  console.log(JSON.stringify({ passed: true, provider: MODEL_PROVIDER, dimensions: query.length,
    networkAttempts, syntheticClassificationCases: cases.length, uncertainCasePassed: true,
    elapsedMs: Math.round(performance.now() - started), processRssMB: Math.round(process.memoryUsage().rss / 1048576),
    note: 'Synthetic smoke checks, not measured institutional accuracy or school-server performance.' }, null, 2));
}

check().catch((error) => { console.error(error.message); process.exitCode = 1; });
