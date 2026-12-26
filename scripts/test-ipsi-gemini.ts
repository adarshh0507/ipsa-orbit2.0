// Run with:  npx tsx scripts/test-ipsi-gemini.ts
// Fake Gemini API on localhost, called through the real /api/ipsi handler.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

let captured: any = null;
let capturedUrl = '';
let mode: 'ok' | '400key' | 429 | 500 | 'blocked' = 'ok';
type Mode = typeof mode;
function chunk(text: string, finish?: string) {
  return `data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text }] }, ...(finish ? { finishReason: finish } : {}) }] })}\r\n\r\n`;
}

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    captured = JSON.parse(body);
    capturedUrl = req.url ?? '';
    assert.equal(req.headers['x-goog-api-key'], 'gem-test');
    const m = mode as Mode;
    if (m === '400key') {
      res.writeHead(400, { 'content-type': 'application/json' });
      return void res.end(JSON.stringify({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] } }));
    }
    if (m === 429 || m === 500) {
      res.writeHead(m, { 'content-type': 'application/json' });
      return void res.end('{"error":{"message":"x"}}');
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const out =
      m === 'blocked'
        ? `data: ${JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } })}\r\n\r\n`
        : chunk('Namaste! 🚀 ') + chunk('15 Dec ko **Tuesday** hai.', 'STOP');
    const buf = Buffer.from(out);
    let i = 0;
    const t = setInterval(() => {
      if (i >= buf.length) return clearInterval(t), void res.end();
      res.write(buf.subarray(i, i + 5));
      i += 5;
    }, 1);
  });
});

const body = {
  messages: [
    { role: 'user', content: 'hi' },
    { role: 'assistant', content: 'Hello!' },
    { role: 'user', content: '15 December ko kaun sa din hai?' },
  ],
  data: { section: 'DS-1', studentName: 'Aarav', holidays: [], notices: [], assignments: [], resources: [], faculty: [], policies: [], labs: [] },
};
let n = 0;
async function call(payload: unknown = body) {
  const { POST } = await import('../src/app/api/ipsi/route');
  return POST(
    new Request('http://localhost:3000/api/ipsi', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'localhost:3000', 'x-forwarded-for': `9.9.9.${++n}` },
      body: JSON.stringify(payload),
    }),
  );
}
let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    console.error(`  FAIL ${name}\n       ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

async function main() {
  await new Promise<void>((r) => server.listen(0, r));
  process.env.GEMINI_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.GEMINI_API_KEY = 'gem-test';
  delete process.env.ANTHROPIC_API_KEY;
  console.log('IPSI route with Gemini');

  await check('streams the answer and sends the right request shape', async () => {
    const r = await call();
    assert.equal(r.status, 200);
    assert.equal(await r.text(), 'Namaste! 🚀 15 Dec ko **Tuesday** hai.');
    assert.match(capturedUrl, /^\/v1beta\/models\/gemini-3\.5-flash-lite:streamGenerateContent\?alt=sse$/);
    assert.deepEqual(captured.contents.map((c: any) => c.role), ['user', 'model', 'user']);
    assert.match(captured.systemInstruction.parts[0].text, /OFFICIAL ACADEMIC CALENDAR/);
    assert.match(captured.systemInstruction.parts[0].text, /VERIFIED DATE FACTS/i);
    assert.equal(captured.generationConfig.thinkingConfig, undefined);
    assert.equal(captured.generationConfig.temperature, undefined);
  });
  await check('a photo is sent as inlineData; only the newest one is kept', async () => {
    const image = { mimeType: 'image/jpeg', data: 'aGVsbG8=' };
    const res = await call({
      ...body,
      messages: [
        { role: 'user', content: 'old', image },
        { role: 'assistant', content: 'ok', image },
        { role: 'user', content: 'Solve this', image: { mimeType: 'image/png', data: 'd29ybGQ=' } },
      ],
    });
    assert.equal(res.status, 200);
    await res.text();
    assert.deepEqual(captured.contents[0].parts, [{ text: 'old' }]);
    assert.deepEqual(captured.contents[1].parts, [{ text: 'ok' }]);
    assert.deepEqual(captured.contents[2].parts, [{ inlineData: { mimeType: 'image/png', data: 'd29ybGQ=' } }, { text: 'Solve this' }]);
  });

  await check('bad or oversized photos are dropped or refused', async () => {
    const res = await call({ ...body, messages: [{ role: 'user', content: 'x', image: { mimeType: 'text/html', data: 'aGk=' } }] });
    await res.text();
    assert.deepEqual(captured.contents[0].parts, [{ text: 'x' }]);
    const big = await call({ ...body, padding: 'a'.repeat(200_000) });
    assert.equal(big.status, 413);
  });

  await check('IPSI_MODEL is honoured', async () => {
    process.env.IPSI_MODEL = 'gemini-2.5-pro';
    await (await call()).text();
    assert.match(capturedUrl, /gemini-2\.5-pro:/);
    assert.equal(captured.generationConfig.thinkingConfig, undefined);
    delete process.env.IPSI_MODEL;
  });
  await check('invalid key (Google sends 400) -> 503 not_configured', async () => {
    mode = '400key';
    const r = await call();
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, 'not_configured');
  });
  await check('429 -> rate_limited, 500 -> busy', async () => {
    mode = 429;
    assert.equal((await call()).status, 429);
    mode = 500;
    const r = await call();
    assert.equal(r.status, 502);
    assert.equal((await r.json()).error, 'busy');
  });
  await check('blocked prompt -> friendly refusal line', async () => {
    mode = 'blocked';
    assert.match(await (await call()).text(), /can't help with that one/);
  });
  await check('IPSI_PROVIDER=anthropic overrides, and no key -> not_configured', async () => {
    process.env.IPSI_PROVIDER = 'anthropic';
    const r = await call();
    assert.equal(r.status, 503);
    delete process.env.IPSI_PROVIDER;
  });
  server.close();
  console.log(`\n${passed} checks passed`);
}
main();
