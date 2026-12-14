// Gemini client tests against a local server that speaks the Gemini REST format (no key or
// network needed). Checks what the official SDK sends and how every failure is reported.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateReply } from '../server/ai/gemini.js';

let server;
let baseUrl;
let last;
let behaviour;
let hits = 0;

const ok = (text, extra = {}) => ({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP', ...extra }] });

before(async () => {
  process.env.GEMINI_API_KEY = 'test-key-not-real';
  process.env.GEMINI_MODEL = 'gemini-3.5-flash';
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      hits += 1;
      last = { url: req.url, key: req.headers['x-goog-api-key'], body: JSON.parse(body || '{}') };
      behaviour(req, res);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const reply = (status, obj) => (req, res) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(obj));
};
const messages = [
  { role: 'system', content: 'RULES + SHOP DATA' },
  { role: 'user', content: 'price of latte?' },
  { role: 'assistant', content: 'earlier answer' },
  { role: 'user', content: 'try again' },
];

test('sends the key in a header, the model in the path, rules as systemInstruction', async () => {
  behaviour = reply(200, ok('A Latte costs ₹170.00.'));
  assert.equal(await generateReply(messages, { baseUrl }), 'A Latte costs ₹170.00.');
  assert.match(last.url, /\/models\/gemini-3\.5-flash:generateContent$/);
  assert.equal(last.key, 'test-key-not-real');
  assert.doesNotMatch(last.url, /key=/); // never in the URL, where it could end up in logs
  assert.equal(last.body.systemInstruction.parts[0].text, 'RULES + SHOP DATA');
  assert.deepEqual(last.body.contents.map((c) => c.role), ['user', 'model', 'user']);
  assert.equal(last.body.generationConfig.temperature, 0.2);
  assert.deepEqual(last.body.generationConfig.thinkingConfig, { thinkingLevel: 'LOW' });
});

const expectError = async (status, pattern, opts = {}) => {
  await assert.rejects(generateReply(messages, { baseUrl, ...opts }), (e) => e.status === status && pattern.test(e.message));
};

test('invalid key -> 503 with an admin hint, no Google details', async () => {
  behaviour = reply(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } });
  await expectError(503, /check GEMINI_API_KEY/);
});

test('quota / rate limit -> 429', async () => {
  behaviour = reply(429, { error: { code: 429, message: 'Resource has been exhausted', status: 'RESOURCE_EXHAUSTED' } });
  await expectError(429, /busy or its quota/);
});

test('unknown model -> 503 naming GEMINI_MODEL', async () => {
  behaviour = reply(404, { error: { code: 404, message: 'models/x is not found', status: 'NOT_FOUND' } });
  await expectError(503, /check GEMINI_MODEL/);
});

test('a server error is retried once', async () => {
  hits = 0;
  behaviour = (req, res) => (hits === 1 ? reply(503, { error: { code: 503, message: 'overloaded' } }) : reply(200, ok('Recovered')))(req, res);
  assert.equal(await generateReply(messages, { baseUrl }), 'Recovered');
  assert.equal(hits, 2);
});

test('persistent server errors -> 502', async () => {
  behaviour = reply(500, { error: { code: 500, message: 'internal' } });
  await expectError(502, /had a problem/);
});

test('safety block and empty answers -> 502', async () => {
  behaviour = reply(200, { promptFeedback: { blockReason: 'SAFETY' }, candidates: [] });
  await expectError(502, /could not answer/);
  behaviour = reply(200, ok(''));
  await expectError(502, /empty answer/);
});

test('slow responses time out -> 504', async () => {
  behaviour = (req, res) => setTimeout(() => reply(200, ok('late'))(req, res), 3000);
  await expectError(504, /too long/, { timeoutMs: 500 });
});

test('missing key -> 503 before any request', async () => {
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  hits = 0;
  await expectError(503, /set GEMINI_API_KEY/);
  assert.equal(hits, 0);
  process.env.GEMINI_API_KEY = saved;
});
