import OpenAI from 'openai';
import { env } from './env.js';

/**
 * The one place that decides which AI model the bots use. Everything goes through OpenRouter, which speaks
 * the OpenAI Responses API, so the agent loop is provider-neutral:
 *
 * - LLM_MODEL (default a Qwen model) handles everyday work: reading, sorting, drafting.
 * - LLM_MODEL_HEAVY (default Claude) handles the harder jobs: bots set to high or extra-high effort, and
 *   any turn where the bot is looking at an image or screenshot.
 *
 * To run a self-hosted model later, point LLM_BASE_URL at an OpenAI-compatible server and change the names.
 */

const defaultHeaders: Record<string, string> = { 'HTTP-Referer': env.appUrl, 'X-Title': env.appName };

export const llm = {
  provider: 'openrouter' as const,
  /** Everyday model. */
  model: env.llmModel,
  /** Model for harder work: high effort, or anything involving an image. */
  heavyModel: env.llmModelHeavy,
  /** A fresh client with the given timeout. */
  client: (timeout: number) => new OpenAI({ apiKey: env.openrouterKey, baseURL: env.llmBaseUrl, timeout, defaultHeaders }),
  /** OpenRouter's built-in web search tool. */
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

/** Pick the model for one call of the agent loop. */
export function pickModel(effort: string | undefined, input: any[]): string {
  if (effort === 'high' || effort === 'xhigh') return llm.heavyModel;
  if (hasRecentImage(input)) return llm.heavyModel;
  return llm.model;
}

/**
 * Prepare stored history for the model. A bot may switch between models mid-conversation, and one model
 * can't read another's encrypted reasoning, so reasoning items (and any legacy compaction items from the
 * upstream xAI setup) are left out.
 */
export function forProvider(input: any[]): any[] {
  return input.filter((it) => it?.type !== 'reasoning' && it?.type !== 'compaction');
}
