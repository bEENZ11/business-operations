// In-process check of the approval flow for app-connection tools, using a pretend "demo" integration and the
// fake model provider. Run by tests/smoke.mjs (needs the same env), or directly: npx tsx tests/approvals.mts
import { startFakeOpenRouter } from './fake-openrouter.mjs';
import { startFakeAnthropic } from './fake-anthropic.mjs';

const anthropic = process.env.LLM_PROVIDER !== 'openrouter';
const fake: any = anthropic ? await startFakeAnthropic() : await startFakeOpenRouter();
if (anthropic) process.env.ANTHROPIC_BASE_URL = fake.url;
else process.env.LLM_BASE_URL = fake.url;

const { db, now } = await import('../server/src/db.js');
const { registerIntegration } = await import('../server/src/integrations/index.js');
const { enqueue, resolveApproval } = await import('../server/src/agent/loop.js');
const { listRows } = await import('../server/src/store.js');
const { initSubagents } = await import('../server/src/agent/subagents.js');
const { initRooms } = await import('../server/src/agent/rooms.js');
// Same start-up migrations as server/src/index.ts.
initSubagents();
initRooms();

const sent: any[] = [];
registerIntegration({
  id: 'demo',
  name: 'Demo',
  description: 'Pretend app for tests.',
  isConnected: async () => true,
  tools: [
    {
      name: 'demo_send_message',
      description: 'Send a message.',
      parameters: { type: 'object', properties: { to: { type: 'string' }, text: { type: 'string' } }, required: ['to', 'text'], additionalProperties: false },
      label: 'Sending a message',
      readOnly: false,
      run: async (args) => { sent.push(args); return { output: 'sent', summary: 'Sent' }; },
    },
  ],
});

const fail = (msg: string) => { console.error(`FAIL: ${msg}`); process.exit(1); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor<T>(fn: () => T | undefined | null | false, what: string): Promise<T> {
  for (let i = 0; i < 100; i++) { const v = fn(); if (v) return v; await sleep(100); }
  return fail(`timed out waiting for ${what}`) as never;
}

const userId = 'usr_test';
const botId = 'bot_test';
db.prepare('INSERT INTO users(id,email,name,created_at) VALUES (?,?,?,?)').run(userId, 'test@example.com', 'Test', now());
db.prepare('INSERT INTO bots(id,user_id,name,is_primary,created_at,updated_at) VALUES (?,?,?,1,?,?)').run(botId, userId, 'Quinn', now(), now());

enqueue(botId, { type: 'user', text: 'run the demo' });

const ap = await waitFor(() => db.prepare("SELECT * FROM approvals WHERE bot_id=? AND status='pending'").get(botId) as any, 'an approval request');
const offered = fake.requests[0]?.body.tools.map((t: any) => t.name ?? t.type) ?? [];
if (!offered.includes('demo_send_message')) fail(`connected app tool not offered: ${offered.join(',')}`);
if (ap.tool !== 'demo_send_message') fail(`approval for wrong tool: ${ap.tool}`);
await sleep(300);
if (sent.length) fail('tool ran before the owner approved it');
const card = listRows(botId).find((r) => r.body.type === 'card' && (r.body as any).card === 'approval');
if (!card || (card.body as any).toolkitName !== 'Demo') fail(`approval card missing or unnamed: ${JSON.stringify(card?.body)}`);

resolveApproval(userId, ap.id, 'allow');
await waitFor(() => sent.length > 0, 'the tool to run after approval');
await waitFor(() => listRows(botId).some((r) => r.body.type === 'message' && (r.body as any).role === 'assistant' && (r.body as any).text?.startsWith('Done:') && !(r.body as any).streaming), 'the final reply');

console.log('approvals ok');
fake.server.close();
process.exit(0);
