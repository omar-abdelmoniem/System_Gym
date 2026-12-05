// ============================================================
// AI Configuration — switch provider/model from .env in one place
// Never expose API keys to the frontend or Electron renderer.
// ============================================================

export type AiProvider = 'gemini' | 'anthropic';

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_key_here',
  'your_gemini_api_key_here',
  'your_anthropic_api_key_here',
  'sk-ant-...',
]);

const rawProvider = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
const provider: AiProvider = rawProvider === 'anthropic' ? 'anthropic' : 'gemini';

export const AI_CONFIG = {
  provider,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  anthropicModel: process.env.AI_MODEL || 'claude-sonnet-4-5',
  /** Active model label based on selected provider */
  model:
    provider === 'anthropic'
      ? process.env.AI_MODEL || 'claude-sonnet-4-5'
      : process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  maxTokens: Number(process.env.AI_MAX_TOKENS) || 1024,
  /** Maximum tool-call iterations per request to prevent infinite loops */
  maxIterations: Number(process.env.AI_MAX_ITERATIONS) || 5,
  /** Rate limiting settings for POST /api/ai/ask */
  rateLimitWindowMs: 60 * 1000,
  rateLimitPerMinute: Number(process.env.AI_RATE_LIMIT_PER_MINUTE) || 10,
};

function cleanEnvKey(raw?: string): string {
  const key = (raw || '').trim();
  if (PLACEHOLDER_VALUES.has(key)) return '';
  return key;
}

export function getGeminiApiKey(): string {
  return cleanEnvKey(process.env.GEMINI_API_KEY);
}

export function getAnthropicApiKey(): string {
  return cleanEnvKey(process.env.ANTHROPIC_API_KEY);
}
