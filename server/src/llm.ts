import OpenAI from 'openai';
import { env } from './env.js';

/**
 * One place that decides which AI provider and model the bots use.
 *
 * - OpenRouter (set OPENROUTER_API_KEY): one account for many models. LLM_MODEL handles everyday work
 *   (a cheap model such as Qwen); LLM_MODEL_HEAVY handles the harder jobs (Claude): bots set to high or
 *   extra-high thinking effort, and any turn where the bot is looking at a computer screen.
 * - xAI (set XAI_API_KEY only): the original Grok setup, kept so the upstream behaviour still works.
 *
 * Both speak the OpenAI Responses API, so the agent loop stays the same and switching later (for example
 * to a self-hosted Qwen server with an OpenAI-compatible endpoint) is a change of LLM_BASE_URL and model names.
 */

export type Provider = 'openrouter' | 'xai';

const provider: Provider = env.openrouterKey ? 'openrouter' : 'xai';

const baseURL = provider === 'openrouter' ? env.llmBaseUrl : 'https://api.x.ai/v1';
const apiKey = provider === 'openrouter' ? env.openrouterKey : env.xaiKey;

const defaultHeaders: Record<string, string> =
  provider === 'openrouter' ? { 'HTTP-Referer': env.appUrl, 'X-Title': env.appName } : {};

export const llm = {
  provider,
  isXai: provider === 'xai',
  /** Everyday model. */
  model: provider === 'openrouter' ? env.llmModel : env.xaiModel,
  /** Model for harder work: high effort, or anything involving the computer screen. */
  heavyModel: provider === 'openrouter' ? env.llmModelHeavy : env.xaiModel,
  /** A fresh client with the given timeout. */
  client: (timeout: number) => new OpenAI({ apiKey, baseURL, timeout, defaultHeaders }),
  /** Built-in web search tool for this provider. */
  webSearchTools: (): any[] => (provider === 'xai' ? [{ type: 'web_search' }, { type: 'x_search' }] : [{ type: 'web_search' }]),
  /** xAI's /responses/compact endpoint only exists on xAI. */
  canCompactNatively: provider === 'xai',
  /** Voice calls, previews and dictation use xAI's realtime and speech APIs. */
  voiceAvailable: Boolean(env.xaiKey),
};

/** Does the recent part of this request include a screenshot (the bot is working on its computer)? */
function hasRecentScreenshot(input: any[], lookback = 6): boolean {
  for (const it of input.slice(-lookback)) {
    const content = it?.type === 'function_call_output' ? it.output : it?.role === 'user' ? it.content : null;
    if (Array.isArray(content) && content.some((c: any) => c?.type === 'input_image')) return true;
  }
  return false;
}

/** Pick the model for one call of the agent loop. */
export function pickModel(effort: string | undefined, input: any[]): string {
  if (effort === 'high' || effort === 'xhigh') return llm.heavyModel;
  if (hasRecentScreenshot(input)) return llm.heavyModel;
  return llm.model;
}

/**
 * Prepare stored history for the provider. On OpenRouter the bot may switch between models mid-conversation,
 * and one model can't read another's encrypted reasoning or xAI's compaction items, so those are left out.
 */
export function forProvider(input: any[]): any[] {
  if (llm.isXai) return input;
  return input.filter((it) => it?.type !== 'reasoning' && it?.type !== 'compaction');
}
