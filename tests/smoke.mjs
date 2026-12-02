// Smoke test: starts the real server against a fake model provider and walks through sign-up, chat, tool use,
// the Library and the app-connection approval flow. Needs no API keys and costs nothing.
// Run with: npm run test:smoke (Anthropic, then OpenRouter). SMOKE_PROVIDER=openrouter runs just one.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFakeOpenRouter } from './fake-openrouter.mjs';
import { startFakeAnthropic } from './fake-anthropic.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'business-ops-smoke-'));
const provider = process.env.SMOKE_PROVIDER === 'openrouter' ? 'openrouter' : 'anthropic';
const fake = provider === 'anthropic' ? await startFakeAnthropic() : await startFakeOpenRouter();
const port = 18000 + Math.floor(Math.random() * 1000);
const base = `http://localhost:${port}`;

const env = {
  ...process.env,
  LLM_PROVIDER: provider,
  ...(provider === 'anthropic' ? { ANTHROPIC_API_KEY: 'sk-ant-test', ANTHROPIC_BASE_URL: fake.url } : { OPENROUTER_API_KEY: 'sk-or-test', LLM_BASE_URL: fake.url }),
  LLM_MODEL_LIGHT: 'test/light',
  LLM_MODEL: 'test/everyday',
  LLM_MODEL_HEAVY: 'test/heavy',
  SESSION_SECRET: 'x'.repeat(64),
  PORT: String(port),
  HOST: '127.0.0.1',
  SERVER_URL: base,
  APP_URL: base,
  DB_PATH: path.join(tmp, 'test.db'),
  FILES_DIR: path.join(tmp, 'files'),
  TEAMMATES_NO_SCHEDULER: '1',
};

let failures = 0;
async function step(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (e) { failures++; console.log(`  ✗ ${name}\n      ${e.message}`); }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tsx = path.join(root, 'node_modules', '.bin', 'tsx');
const server = spawn(tsx, ['src/index.ts'], { cwd: path.join(root, 'server'), env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));

let cookie = '';
async function api(p, opts = {}) {
  const res = await fetch(`${base}${p}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Origin: base, ...(cookie ? { Cookie: cookie } : {}), ...(opts.headers ?? {}) },
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return res;
}
async function waitFor(fn, what, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(150); }
  throw new Error(`timed out waiting for ${what}`);
}

try {
  console.log(`Business Ops smoke test (${provider})\n`);
  await waitFor(async () => (await fetch(`${base}/api/health`).catch(() => null))?.ok, 'server to start');

  await step(`health reports the ${provider} models`, async () => {
    const h = await (await api('/api/health')).json();
    assert(h.provider === provider && h.lightModel === 'test/light' && h.model === 'test/everyday' && h.heavyModel === 'test/heavy', JSON.stringify(h));
  });

  await step('sign-up rejects a short password', async () => {
    const r = await api('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email: 'matt@example.com', password: 'short' }) });
    assert(r.status === 400, `status ${r.status}`);
  });

  await step('sign-up creates an account and signs in', async () => {
    const r = await api('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email: 'matt@example.com', password: 'correct horse battery', name: 'Matt' }) });
    assert(r.ok, `status ${r.status} ${await r.text()}`);
    const me = await (await api('/api/auth/me')).json();
    assert(me.user?.email === 'matt@example.com', JSON.stringify(me));
  });

  await step('wrong password is refused, right one works', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    cookie = '';
    const bad = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'matt@example.com', password: 'wrong password!!' }) });
    assert(bad.status === 401, `wrong password gave ${bad.status}`);
    const good = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'MATT@example.com', password: 'correct horse battery' }) });
    assert(good.ok, `login gave ${good.status}`);
  });

  let botId = '';
  await step('a primary Bot is ready', async () => {
    const { bots } = await (await api('/api/bots')).json();
    const primary = bots.find((b) => b.isPrimary);
    assert(primary, 'no primary bot');
    botId = primary.id;
  });

  const rows = async () => (await (await api(`/api/bots/${botId}/rows`)).json()).rows;
  const lastAssistant = async () => (await rows()).filter((r) => r.body.type === 'message' && r.body.role === 'assistant' && !r.body.streaming).pop()?.body.text;

  await step('chat: message in, streamed reply out (everyday model)', async () => {
    await api(`/api/bots/${botId}/messages`, { method: 'POST', body: JSON.stringify({ text: 'Hi there' }) });
    const text = await waitFor(async () => { const t = await lastAssistant(); return t?.includes('Hi there') ? t : null; }, 'a reply');
    assert(text === 'Hello! You said: Hi there', text);
    const req = fake.requests.at(-1);
    assert(req.body.model === 'test/everyday', `model ${req.body.model}`);
    if (provider === 'anthropic') {
      assert(req.headers['x-api-key'] === 'sk-ant-test' || req.headers.authorization === 'Bearer sk-ant-test', 'missing Anthropic key');
      assert(typeof req.body.system === 'string' && req.body.system.length > 0, 'system prompt not sent as system');
      assert(req.body.messages.at(-1).role === 'user', 'last message should be the user');
    } else {
      assert(req.headers.authorization === 'Bearer sk-or-test', 'missing OpenRouter key');
      assert(req.headers['x-title'] === 'Business Ops', `x-title ${req.headers['x-title']}`);
    }
    const names = req.body.tools.map((t) => t.name ?? t.type);
    assert(names.includes('save_file') && names.includes('web_search'), names.join(','));
    assert(!names.some((n) => /computer_|shell|open_browser|x_search|COMPOSIO|request_app_connection/.test(n)), `old tools still offered: ${names.join(',')}`);
    assert(!req.body.include, 'should not ask for encrypted reasoning');
  });

  await step('tools: Bot saves a file to its Library', async () => {
    await api(`/api/bots/${botId}/messages`, { method: 'POST', body: JSON.stringify({ text: 'Please save a note' }) });
    await waitFor(async () => (await lastAssistant())?.startsWith('Done:'), 'the tool result');
    const list = await (await api(`/api/bots/${botId}/files`)).json();
    assert(list.files.some((f) => f.name === 'smoke-test.md'), JSON.stringify(list));
    const { url } = await (await api(`/api/bots/${botId}/files/download`, { method: 'POST', body: JSON.stringify({ path: 'smoke-test.md' }) })).json();
    const file = await (await api(url)).text();
    assert(file.includes('Saved by the fake model.'), file);
    if (provider === 'anthropic') {
      // Claude's thinking block must go back unchanged, before the tool call, with the tool result after it.
      const req = fake.requests.at(-1);
      const msgs = req.body.messages;
      const asst = msgs.at(-2);
      assert(asst.role === 'assistant' && asst.content[0].type === 'thinking' && asst.content[0].signature && asst.content[1].type === 'tool_use', JSON.stringify(asst));
      const result = msgs.at(-1).content[0];
      assert(result.type === 'tool_result' && result.tool_use_id === asst.content[1].id, JSON.stringify(msgs.at(-1)));
    }
  });

  await step('models: Low effort uses the light model, Max the heavy one', async () => {
    const setEffort = (effort) => api(`/api/bots/${botId}`, { method: 'PATCH', body: JSON.stringify({ effort }) });
    for (const [effort, model] of [['low', 'test/light'], ['xhigh', 'test/heavy'], ['medium', 'test/everyday']]) {
      const r = await setEffort(effort);
      assert(r.ok, `PATCH effort gave ${r.status}`);
      const before = fake.requests.length;
      await api(`/api/bots/${botId}/messages`, { method: 'POST', body: JSON.stringify({ text: `Hi on ${effort}` }) });
      await waitFor(async () => (await lastAssistant())?.includes(`Hi on ${effort}`), `a reply on ${effort}`);
      const req = fake.requests.slice(before).find((q) => q.body.stream);
      assert(req?.body.model === model, `${effort} used ${req?.body.model}, expected ${model}`);
    }
  });

  await step('Library refuses paths outside the Bot folder', async () => {
    const r = await api(`/api/bots/${botId}/files/download`, { method: 'POST', body: JSON.stringify({ path: '../../test.db' }) });
    assert(r.status === 404 || r.status === 400, `status ${r.status}`);
  });

  await step('Apps screen lists our own integrations (none yet)', async () => {
    const r = await (await api('/api/apps')).json();
    assert(Array.isArray(r.apps) && r.total === 0, JSON.stringify(r));
  });

  await step('old computer and voice endpoints are gone', async () => {
    for (const p of ['/api/computer', '/api/voice/options', '/api/auth/google/start']) {
      const r = await api(p);
      assert(r.status === 404 || r.headers.get('content-type')?.includes('text/html'), `${p} still answers ${r.status}`);
    }
  });

  await step('unsigned requests are refused', async () => {
    const r = await fetch(`${base}/api/bots`);
    assert(r.status === 401, `status ${r.status}`);
  });
} finally {
  server.kill();
  fake.server.close();
}

// Approvals for app-connection tools, tested in-process with a pretend integration.
await step('approvals: app tool that changes something waits for the owner', async () => {
  const out = await new Promise((resolve) => {
    const p = spawn(tsx, [path.join(root, 'tests', 'approvals.mts')], {
      cwd: path.join(root, 'server'),
      env: { ...env, DB_PATH: path.join(tmp, 'approvals.db') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let s = '';
    p.stdout.on('data', (d) => (s += d));
    p.stderr.on('data', (d) => (s += d));
    p.on('close', (code) => resolve({ code, s }));
  });
  assert(out.code === 0, out.s.trim().split('\n').slice(-8).join('\n      '));
});

fs.rmSync(tmp, { recursive: true, force: true });
if (failures) {
  console.log(`\n${failures} check(s) failed. Server log tail:\n${log.split('\n').slice(-25).join('\n')}`);
  process.exit(1);
}
console.log('\nAll checks passed.');
