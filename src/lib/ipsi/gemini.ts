import type { IpsiChatMessage } from './types';
import type { StartResult } from './anthropic';

// Talks to Google's Gemini API (Google AI Studio key) with plain fetch and turns the event stream
// into plain text, exactly like anthropic.ts does for Claude.
//
// Settings (host environment variables, never in code):
//   GEMINI_API_KEY      required for Gemini. Create one free at https://aistudio.google.com/apikey
//   IPSI_MODEL          optional. Defaults to gemini-3.5-flash-lite.
//   GEMINI_BASE_URL     optional. Only for a proxy or for testing.

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_TOKENS = 2048;
const REFUSAL_LINE = "Sorry, I can't help with that one. Want to try something else, like your classes or a study doubt? 🚀";

interface StreamInput {
  stable: string;
  dynamic: string;
  messages: IpsiChatMessage[];
  signal?: AbortSignal;
}

interface GeminiChunk {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

export function geminiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || undefined;
}

export async function startGeminiStream({ stable, dynamic, messages, signal }: StreamInput): Promise<StartResult> {
  const apiKey = geminiKey();
  if (!apiKey) return { ok: false, status: 503, code: 'not_configured' };

  const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
  const model = (process.env.IPSI_MODEL || DEFAULT_MODEL).replace(/^models\//, '');

  // Gemini uses "model" for the assistant, and wants the roles to alternate.
  type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
  const contents: { role: 'user' | 'model'; parts: Part[] }[] = [];
  for (const m of messages) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    const parts: Part[] = m.image ? [{ inlineData: m.image }, { text: m.content }] : [{ text: m.content }];
    if (last && last.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  }

  const generationConfig: Record<string, unknown> = { maxOutputTokens: MAX_TOKENS };
  // 2.5 Flash "thinks" first and that eats the answer budget; a chat companion does not need it.
  if (/^gemini-2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `${stable}\n\n${dynamic}` }] },
        contents,
        generationConfig,
      }),
      signal,
    });
  } catch {
    return { ok: false, status: 502, code: 'failed' };
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => '');
    console.error(`[ipsi] Gemini API error ${upstream.status}: ${detail.slice(0, 300)}`);
    // Google answers a wrong key with 400 + API_KEY_INVALID, so look at the body too.
    if (upstream.status === 401 || upstream.status === 403 || /API_KEY_INVALID|API key not valid/i.test(detail)) {
      return { ok: false, status: 503, code: 'not_configured' };
    }
    if (upstream.status === 429) return { ok: false, status: 429, code: 'rate_limited' };
    if (upstream.status === 400 || upstream.status === 404) return { ok: false, status: 502, code: 'bad_request' };
    return { ok: false, status: 502, code: upstream.status >= 500 ? 'busy' : 'failed' };
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  let sentText = false;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) {
            if (!sentText) controller.enqueue(encoder.encode(REFUSAL_LINE));
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });

          let sep: number;
          let out = '';
          let blocked = false;
          while ((sep = buffer.search(/\r?\n\r?\n/)) !== -1) {
            const block = buffer.slice(0, sep);
            buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, '');
            const dataLine = block.split(/\r?\n/).find((l) => l.startsWith('data:'));
            if (!dataLine) continue;

            let evt: GeminiChunk;
            try {
              evt = JSON.parse(dataLine.slice(5).trim());
            } catch {
              continue;
            }
            if (evt.error) {
              console.error(`[ipsi] Gemini stream error: ${evt.error.message ?? 'unknown'}`);
              if (out) controller.enqueue(encoder.encode(out));
              controller.error(new Error('upstream_error'));
              return;
            }
            if (evt.promptFeedback?.blockReason) blocked = true;
            const cand = evt.candidates?.[0];
            for (const p of cand?.content?.parts ?? []) if (p.text && !p.thought) out += p.text;
            if (cand?.finishReason && /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/.test(cand.finishReason)) blocked = true;
          }

          if (out) {
            sentText = true;
            controller.enqueue(encoder.encode(out));
            return;
          }
          if (blocked && !sentText) {
            sentText = true;
            controller.enqueue(encoder.encode(REFUSAL_LINE));
            controller.close();
            return;
          }
        }
      } catch (err) {
        controller.error(err);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });

  return { ok: true, stream };
}
