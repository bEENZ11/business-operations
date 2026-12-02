import OpenAI from 'openai';
import { env } from './env.js';
import { anthropicClient } from './llm-anthropic.js';

/**
 * The one place that decides which AI model the bots use.
 *
 * Provider (LLM_PROVIDER): `anthropic` talks to Claude directly with ANTHROPIC_API_KEY; `openrouter` goes
 * through OpenRouter with OPENROUTER_API_KEY. Either way the agent loop sees the same OpenAI Responses-style
 * client, so switching provider is a settings change, not a code change.
 *
 * Three model tiers, picked per bot from its "Thinking effort" setting:
 *
 * - Low effort → LLM_MODEL_LIGHT (Claude Haiku): high-volume, simple work such as sorting enquiries.
 * - Medium or High → LLM_MODEL (Claude Sonnet): everyday work such as marketing and planning.
 * - Max → LLM_MODEL_HEAVY (Claude Opus): the tricky cases. Bots can also hand one tricky job to an Opus
 *   helper with spawn_subagent's `tricky` option, so they don't have to run on Opus all the time.
 *
 * A light bot looking at an image or screenshot moves up to the everyday model for that step.
 */

const DEFAULT_MODELS = {
  anthropic: { light: 'claude-haiku-5-5', standard: 'claude-sonnet-5-5', heavy: 'claude-opus-5-5' },
  openrouter: { light: 'anthropic/claude-haiku-5.5', standard: 'anthropic/claude-sonnet-5.5', heavy: 'anthropic/claude-opus-5.5' },
} as const;

const provider = env.llmProvider;
const models = {
  light: env.llmModelLight ?? DEFAULT_MODELS[provider].light,
  standard: env.llmModel ?? DEFAULT_MODELS[provider].standard,
  heavy: env.llmModelHeavy ?? DEFAULT_MODELS[provider].heavy,
};

const defaultHeaders: Record<string, string> = { 'HTTP-Referer': env.appUrl, 'X-Title': env.appName };

export const llm = {
  provider,
  /** Model for simple, high-volume work (low effort bots). */
  lightModel: models.light,
  /** Everyday model. */
  model: models.standard,
  /** Model for the hardest work (bots on Max effort, and tricky-case helpers). */
  heavyModel: models.heavy,
  /** A fresh client with the given timeout, with the OpenAI Responses API's `responses.create` shape. */
  client: (timeout: number): any =>
    provider === 'anthropic'
      ? anthropicClient({ apiKey: env.anthropicKey!, baseURL: env.anthropicBaseUrl, timeout })
      : new OpenAI({ apiKey: env.openrouterKey, baseURL: env.llmBaseUrl, timeout, defaultHeaders }),
  /** The provider's built-in web search tool. */
  webSearchTools: (): any[] => [{ type: 'web_search' }],
};

/** Does the recent part of this request include an image (a screenshot or an uploaded photo)? */
function hasRecentImage(input: any[], lookback = 6): boolean {
  for (const it of input.slice(-lookback)) {
    const content = it?.type === 'function_call_output' ? it.output : it?.role === 'user' ? it.content : null;
    if (Array.isArray(content) && content.some((c: any) => c?.type === 'input_image')) return true;
  }
  return false;
}

/** Pick the model for one call of the agent loop, from the bot's effort setting. */
export function pickModel(effort: string | undefined, input: any[]): string {
  if (effort === 'xhigh') return llm.heavyModel;
  if (effort === 'low') return hasRecentImage(input) ? llm.model : llm.lightModel;
  return llm.model;
}

/**
 * Prepare stored history for the provider.
 *
 * Claude's own blocks (thinking, web search results) are kept under `anthropic` on each item and must go
 * back to Anthropic unchanged, so nothing is dropped there. OpenRouter can't read them, so for OpenRouter
 * reasoning and search items are left out and the extra field is removed.
 */
export function forProvider(input: any[]): any[] {
  if (provider === 'anthropic') return input.filter((it) => it?.type !== 'compaction');
  return input
    .filter((it) => it?.type !== 'reasoning' && it?.type !== 'compaction' && !(it?.type === 'web_search_call' && it?.anthropic))
    .map((it) => {
      if (!it?.anthropic) return it;
      const { anthropic: _drop, ...rest } = it;
      return rest;
    });
}
