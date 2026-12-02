import type { Integration, IntegrationTool } from './types.js';

export type { Integration, IntegrationTool } from './types.js';

/**
 * Every app connection the bots can use. Add a new integration by writing a module in this folder that
 * exports an `Integration` and listing it here. Nothing is registered yet: Gmail, Google Calendar and
 * Google Sheets are the first planned (see docs/plan/).
 */
export const INTEGRATIONS: Integration[] = [];

const byId = new Map<string, Integration>();
const toolIndex = new Map<string, { integration: Integration; tool: IntegrationTool }>();

export function registerIntegration(i: Integration) {
  if (byId.has(i.id)) throw new Error(`Integration "${i.id}" registered twice`);
  for (const t of i.tools) {
    if (!t.name.startsWith(`${i.id}_`)) throw new Error(`Tool "${t.name}" must start with "${i.id}_"`);
    if (toolIndex.has(t.name)) throw new Error(`Tool "${t.name}" registered twice`);
    toolIndex.set(t.name, { integration: i, tool: t });
  }
  byId.set(i.id, i);
}

for (const i of INTEGRATIONS) registerIntegration(i);

export const listIntegrations = () => [...byId.values()];
export const getIntegration = (id: string) => byId.get(id);
export const findIntegrationTool = (name: string) => toolIndex.get(name);

/** The ids of the integrations this user has connected. */
export async function connectedIntegrations(userId: string): Promise<Set<string>> {
  const out = new Set<string>();
  for (const i of byId.values()) {
    try { if (await i.isConnected(userId)) out.add(i.id); } catch (e) { console.warn(`[integrations] ${i.id} status check failed`, (e as Error).message); }
  }
  return out;
}

/** Function tools for the model: only those from apps this user has connected. */
export async function integrationSchemas(userId: string): Promise<any[]> {
  const connected = await connectedIntegrations(userId);
  return [...byId.values()]
    .filter((i) => connected.has(i.id))
    .flatMap((i) => i.tools.map((t) => ({ type: 'function', name: t.name, description: `[${i.name}] ${t.description}`, parameters: t.parameters })));
}
