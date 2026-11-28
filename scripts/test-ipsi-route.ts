// Run with:  npx tsx scripts/test-ipsi-route.ts
// Starts a fake Claude API on localhost and calls the real /api/ipsi handler against it.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

type Captured = { system: { type: string; text: string; cache_control?: unknown }[]; messages: { role: string; content: string }[]; model: string; stream: boolean } | null;

let captured: Captured = null;
let mode: 'ok' | 401 | 429 | 500 | 'midstream-error' | 'refusal' = 'ok';

const sse = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    captured = JSON.parse(body);
    assert.equal(req.headers['x-api-key'], 'test-key');
    assert.equal(req.headers['anthropic-version'], '2023-06-01');
    if (mode === 401 || mode === 429 || mode === 500) {
      res.writeHead(mode, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ type: 'error', error: { type: 'x', message: 'nope' } }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const events =
      mode === 'refusal'
        ? [sse('message_start', { message: {} }), sse('message_delta', { delta: { stop_reason: 'refusal' } }), sse('message_stop', {})]
        : [
            sse('message_start', { message: {} }),
            sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
            sse('ping', {}),
            sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Namaste! 🚀 ' } }),
            sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: '15 Dec ko **Tuesday** hai.' } }),
            mode === 'midstream-error'
              ? sse('error', { error: { type: 'overloaded_error', message: 'Overloaded' } })
              : sse('content_block_stop', { index: 0 }) + sse('message_delta', { delta: { stop_reason: 'end_turn' } }) + sse('message_stop', {}),
          ];
    // Cut the stream into awkward pieces (even inside a multi-byte emoji) to test the parser.
    const buf = Buffer.from(events.join(''));
    let i = 0;
    const timer = setInterval(() => {
      if (i >= buf.length) {
        clearInterval(timer);
        res.end();
        return;
      }
      res.write(buf.subarray(i, i + 7));
      i += 7;
    }, 1);
  });
});

async function call(body: unknown, headers: Record<string, string> = {}) {
  const { POST } = await import('../src/app/api/ipsi/route');
  return POST(
    new Request('http://localhost:3000/api/ipsi', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'localhost:3000', 'x-forwarded-for': headers['x-forwarded-for'] ?? '1.1.1.1', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

const baseBody = {
  messages: [{ role: 'user', content: '15 December ko kaun sa din hai aur kaunsi class hai?' }],
  data: {
    section: 'DS-1',
    studentName: 'Aarav',
    holidays: [{ date: '2026-12-25', reason: 'Christmas' }],
    notices: [{ title: 'Mid-sem schedule', category: 'exam', date: '2026-09-28', description: 'Starts 14 Oct', priority: 'urgent', pinned: true }],
    assignments: [],
    resources: [],
    faculty: [],
    policies: [{ title: 'Attendance', category: 'Rules', text: 'Minimum 75% attendance is compulsory.' }],
    labs: [],
  },
};

let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (err) {
    console.error(`  FAIL ${name}\n       ${(err as Error).message}`);
    process.exitCode = 1;
  }
}

async function main() {
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as AddressInfo).port;
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`;

  console.log('IPSI route');

  await check('no API key -> 503 not_configured (the chat then uses offline mode)', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const res = await call(baseBody, { 'x-forwarded-for': '9.9.9.1' });
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error, 'not_configured');
  });

  process.env.ANTHROPIC_API_KEY = 'test-key';

  await check('streams text and sends the right request to Claude', async () => {
    mode = 'ok';
    const res = await call(baseBody, { 'x-forwarded-for': '9.9.9.2' });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/plain/);
    const text = await res.text();
    assert.equal(text, 'Namaste! 🚀 15 Dec ko **Tuesday** hai.');
    assert.ok(captured);
    const c = captured as NonNullable<Captured>;
    assert.equal(c.model, 'claude-sonnet-5-5');
    assert.equal(c.stream, true);
    assert.equal(c.messages.at(-1)?.role, 'user');
    assert.ok(c.system[0].cache_control, 'stable block is cached');
    const all = c.system.map((s) => s.text).join('\n');
    assert.match(all, /You are IPSI/);
    assert.match(all, /WEEKLY TIMETABLES/);
    assert.match(all, /December 2026: .*Tue 1,8,15,22,29/);
    assert.match(all, /ASKED \("15 december"\): Tuesday, 15 Dec 2026/);
    assert.match(all, /Student: Aarav, section DS-1/);
    assert.match(all, /Christmas/);
    assert.match(all, /Minimum 75% attendance/);
    assert.match(all, /Mid-sem schedule/);
  });

  await check('IPSI_MODEL overrides the model', async () => {
    process.env.IPSI_MODEL = 'claude-haiku-5-5';
    mode = 'ok';
    await (await call(baseBody, { 'x-forwarded-for': '9.9.9.3' })).text();
    assert.equal((captured as NonNullable<Captured>).model, 'claude-haiku-5-5');
    delete process.env.IPSI_MODEL;
  });

  await check('Claude 401 -> 503, 429 -> 429, 500 -> 502 busy', async () => {
    mode = 401;
    assert.equal((await call(baseBody, { 'x-forwarded-for': '9.9.9.4' })).status, 503);
    mode = 429;
    assert.equal((await call(baseBody, { 'x-forwarded-for': '9.9.9.4' })).status, 429);
    mode = 500;
    const res = await call(baseBody, { 'x-forwarded-for': '9.9.9.4' });
    assert.equal(res.status, 502);
    assert.equal((await res.json()).error, 'busy');
  });

  await check('stream error mid-way: the text so far arrives, then the stream fails', async () => {
    mode = 'midstream-error';
    const res = await call(baseBody, { 'x-forwarded-for': '9.9.9.5' });
    const reader = res.body!.getReader();
    let got = '';
    let failed = false;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        got += new TextDecoder().decode(value, { stream: true });
      }
    } catch {
      failed = true;
    }
    assert.ok(failed, 'reader should reject');
    assert.ok(got.startsWith('Namaste!'), `got: ${got}`);
  });

  await check('refusal with no text gives a friendly line', async () => {
    mode = 'refusal';
    const text = await (await call(baseBody, { 'x-forwarded-for': '9.9.9.6' })).text();
    assert.match(text, /can't help with that one/);
  });

  await check('bad input is rejected', async () => {
    assert.equal((await call('not json', { 'x-forwarded-for': '9.9.9.7' })).status, 400);
    assert.equal((await call({ messages: [] }, { 'x-forwarded-for': '9.9.9.7' })).status, 400);
    assert.equal((await call({ messages: [{ role: 'assistant', content: 'hi' }] }, { 'x-forwarded-for': '9.9.9.7' })).status, 400);
    assert.equal((await call('x'.repeat(130_000), { 'x-forwarded-for': '9.9.9.7' })).status, 413);
  });

  await check('another website cannot call it', async () => {
    const res = await call(baseBody, { origin: 'https://evil.example', 'x-forwarded-for': '9.9.9.8' });
    assert.equal(res.status, 403);
    const ok = await call(baseBody, { origin: 'http://localhost:3000', 'x-forwarded-for': '9.9.9.8' });
    assert.equal(ok.status, 200);
    await ok.text().catch(() => '');
  });

  await check('untrusted data is trimmed and conversation is cleaned', async () => {
    mode = 'ok';
    const res = await call(
      {
        messages: [
          { role: 'assistant', content: 'stray' },
          { role: 'user', content: 'a' },
          { role: 'user', content: 'b' },
        ],
        data: { section: 'DS-9', policies: [{ title: 't', text: 'z'.repeat(5000) }], holidays: [{ date: 'junk', reason: 'x' }] },
      },
      { 'x-forwarded-for': '9.9.9.9' },
    );
    await res.text();
    const c = captured as NonNullable<Captured>;
    assert.equal(c.messages.length, 1);
    assert.equal(c.messages[0].content, 'a\n\nb');
    const all = c.system.map((s) => s.text).join('\n');
    assert.match(all, /section DS-1/); // invalid section falls back
    assert.ok(!all.includes('z'.repeat(1900)));
  });

  await check('rate limit: 13th request in a minute is refused', async () => {
    mode = 'ok';
    let last = 200;
    for (let i = 0; i < 13; i++) {
      const res = await call(baseBody, { 'x-forwarded-for': '7.7.7.7' });
      last = res.status;
      await res.text().catch(() => '');
    }
    assert.equal(last, 429);
  });

  server.close();
  console.log(`\n${passed} checks passed${process.exitCode ? ', some FAILED' : ''}`);
  process.exit(process.exitCode ?? 0);
}

main();
