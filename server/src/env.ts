import fs from 'node:fs';

/** Reads TEAMMATES_<name>, falling back to the pre-rename GROKBOT_<name> so existing .env files keep working. */
export const appEnv = (name: string): string | undefined => process.env[`TEAMMATES_${name}`] ?? process.env[`GROKBOT_${name}`];

/** Default database file. Installs from before the rename keep using data/grokbot.db until it is renamed. */
function defaultDbPath(): string {
  const current = new URL('../../data/teammates.db', import.meta.url).pathname;
  const legacy = new URL('../../data/grokbot.db', import.meta.url).pathname;
  return !fs.existsSync(current) && fs.existsSync(legacy) ? legacy : current;
}

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

/** Which AI provider to use, and a clear error if its key is missing. */
function llmProvider(): 'anthropic' | 'openrouter' {
  const set = (process.env.LLM_PROVIDER ?? '').trim().toLowerCase();
  const p = set || (process.env.ANTHROPIC_API_KEY ? 'anthropic' : process.env.OPENROUTER_API_KEY ? 'openrouter' : 'anthropic');
  if (p !== 'anthropic' && p !== 'openrouter') throw new Error(`LLM_PROVIDER must be "anthropic" or "openrouter", not "${set}"`);
  const key = p === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENROUTER_API_KEY';
  if (!process.env[key]) throw new Error(`Missing env ${key} (needed for LLM_PROVIDER=${p}). Add it to .env.`);
  return p;
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const isLoopbackUrl = (u: string) => {
  try { return LOOPBACK_HOSTS.has(new URL(u).hostname); } catch { return false; }
};

/** Interface to listen on. Loopback by default; set HOST=0.0.0.0 only behind auth (see SECURITY.md). */
const host = process.env.HOST ?? '127.0.0.1';
const serverUrl = process.env.SERVER_URL ?? `http://localhost:${process.env.PORT ?? 8787}`;

export const env = {
  port: Number(process.env.PORT ?? 8787),
  host,
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  /** Public URL of this server, used for app-connection (OAuth) callbacks. */
  serverUrl,
  /**
   * AI models (see llm.ts). LLM_PROVIDER picks Anthropic (Claude directly, ANTHROPIC_API_KEY) or OpenRouter
   * (OPENROUTER_API_KEY). Left unset, it's Anthropic when an Anthropic key is present. The three model
   * settings are optional; each provider has Claude Haiku, Sonnet and Opus as defaults.
   */
  llmProvider: llmProvider(),
  anthropicKey: process.env.ANTHROPIC_API_KEY || undefined,
  anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL || undefined,
  openrouterKey: process.env.OPENROUTER_API_KEY || undefined,
  llmBaseUrl: process.env.LLM_BASE_URL ?? 'https://openrouter.ai/api/v1',
  llmModelLight: process.env.LLM_MODEL_LIGHT || undefined,
  llmModel: process.env.LLM_MODEL || undefined,
  llmModelHeavy: process.env.LLM_MODEL_HEAVY || undefined,
  /** Name sent to OpenRouter so usage shows up against this app in its dashboard. */
  appName: process.env.APP_NAME ?? 'Business Ops',
  sessionSecret: req('SESSION_SECRET'),
  /**
   * Passwordless email sign-in for local testing (normal accounts use email and password). It lets anyone sign in as any email, so it only
   * turns on when the server listens on loopback and SERVER_URL is a localhost URL.
   */
  devLogin: process.env.DEV_LOGIN === '1' && LOOPBACK_HOSTS.has(host) && isLoopbackUrl(serverUrl),
  devLoginRequested: process.env.DEV_LOGIN === '1',
  /** Origins allowed to send state-changing requests (the web app and this server). */
  trustedOrigins: [...new Set([process.env.APP_URL ?? 'http://localhost:5173', serverUrl].map((u) => { try { return new URL(u).origin; } catch { return ''; } }).filter(Boolean))],
  /**
   * Who may create an account: comma-separated emails and/or @domains. Unset means anyone, but only
   * while SERVER_URL is a localhost URL; a public server with no list accepts no new sign-ups, because
   * every account spends the owner's OpenRouter credit.
   */
  allowedEmails: (process.env.ALLOWED_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  openSignup: isLoopbackUrl(serverUrl),
  /** Mark cookies Secure when the server is reached over HTTPS. */
  secureCookies: serverUrl.startsWith('https://'),
  dbPath: process.env.DB_PATH ?? defaultDbPath(),
  /** Where each bot's Library files are stored. */
  filesDir: process.env.FILES_DIR ?? new URL('../../data/files', import.meta.url).pathname,
};

