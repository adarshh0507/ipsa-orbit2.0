import { startClaudeStream, type StartResult } from './anthropic';
import { geminiKey, startGeminiStream } from './gemini';
import type { IpsiChatMessage } from './types';

// Picks which AI service answers. IPSI_PROVIDER=gemini|anthropic forces one; otherwise whichever key
// is present is used (Gemini first, because it has a free tier), so just adding a key is enough.

export type IpsiProvider = 'gemini' | 'anthropic';

export function pickProvider(): IpsiProvider {
  const forced = (process.env.IPSI_PROVIDER || '').toLowerCase();
  if (forced === 'gemini' || forced === 'anthropic') return forced;
  if (geminiKey()) return 'gemini';
  return 'anthropic';
}

export function startIpsiStream(input: {
  stable: string;
  dynamic: string;
  messages: IpsiChatMessage[];
  signal?: AbortSignal;
}): Promise<StartResult> {
  return pickProvider() === 'gemini' ? startGeminiStream(input) : startClaudeStream(input);
}
