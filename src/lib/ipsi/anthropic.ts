import type { IpsiChatMessage } from './types';

// Talks to the Claude Messages API with plain fetch (no extra package needed) and turns the event
// stream into plain text that the chat window can show as it arrives.
//
// Settings (set these in the host's environment variables, never in code):
//   ANTHROPIC_API_KEY   required. Create one at console.anthropic.com
//   IPSI_MODEL          optional. Defaults to claude-sonnet-5-5. claude-haiku-5-5 is cheaper and faster.
//   ANTHROPIC_BASE_URL  optional. Only for a proxy or for testing.

export type IpsiErrorCode = 'not_configured' | 'rate_limited' | 'busy' | 'bad_request' | 'failed';

export type StartResult =
  | { ok: true; stream: ReadableStream<Uint8Array> }
  | { ok: false; status: number; code: IpsiErrorCode };

const DEFAULT_MODEL = 'claude-sonnet-5-5';
const MAX_TOKENS = 1400;

interface StreamInput {
  stable: string;
  dynamic: string;
  messages: IpsiChatMessage[];
  signal?: AbortSignal;
}

export async function startClaudeStream({ stable, dynamic, messages, signal }: StreamInput): Promise<StartResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { ok: false, status: 503, code: 'not_configured' };

  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');
  const model = process.env.IPSI_MODEL || DEFAULT_MODEL;

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: MAX_TOKENS,
        stream: true,
        system: [
          // The long, unchanging part is cached so repeat questions are quicker and cheaper.
          { type: 'text', text: stable, cache_control: { type: 'ephemeral' } },
          { type: 'text', text: dynamic },
        ],
        messages: messages.map(({ role, content, image }) => ({
          role,
          content: image
            ? [
                { type: 'image', source: { type: 'base64', media_type: image.mimeType, data: image.data } },
                { type: 'text', text: content },
              ]
            : content,
        })),
      }),
      signal,
    });
  } catch {
    return { ok: false, status: 502, code: 'failed' };
  }

  if (!upstream.ok || !upstream.body) {
    // Details stay in the server log; the student only sees a friendly message.
    const detail = await upstream.text().catch(() => '');
    console.error(`[ipsi] Claude API error ${upstream.status}: ${detail.slice(0, 300)}`);
    if (upstream.status === 401 || upstream.status === 403) return { ok: false, status: 503, code: 'not_configured' };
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
        // Keep reading until there is something to send, or the model has finished.
        for (;;) {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });

          let sep: number;
          let out = '';
          let finished = false;
          while ((sep = buffer.search(/\r?\n\r?\n/)) !== -1) {
            const block = buffer.slice(0, sep);
            buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, '');
            const dataLine = block.split(/\r?\n/).find((l) => l.startsWith('data:'));
            if (!dataLine) continue;

            let evt: {
              type?: string;
              delta?: { type?: string; text?: string; stop_reason?: string };
              error?: { message?: string };
            };
            try {
              evt = JSON.parse(dataLine.slice(5).trim());
            } catch {
              continue;
            }

            if (evt.type === 'content_block_delta' && evt.delta?.type === 'text_delta' && evt.delta.text) {
              out += evt.delta.text;
            } else if (evt.type === 'message_delta' && evt.delta?.stop_reason === 'refusal' && !sentText && !out) {
              out += "Sorry, I can't help with that one. Want to try something else, like your classes or a study doubt? 🚀";
            } else if (evt.type === 'error') {
              console.error(`[ipsi] Claude stream error: ${evt.error?.message ?? 'unknown'}`);
              if (out) controller.enqueue(encoder.encode(out));
              controller.error(new Error('upstream_error'));
              return;
            } else if (evt.type === 'message_stop') {
              finished = true;
            }
          }

          if (out) {
            sentText = true;
            controller.enqueue(encoder.encode(out));
            if (finished) controller.close();
            return;
          }
          if (finished) {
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
