import Anthropic from '@anthropic-ai/sdk';

/**
 * Talks to Claude directly through Anthropic's Messages API, while looking to the rest of the app like the
 * OpenAI Responses API client it was written for (`client.responses.create(...)`).
 *
 * The agent loop stores history as Responses items (user messages, assistant messages, function_call and
 * function_call_output). This adapter turns those into Anthropic messages on the way out, and turns Claude's
 * reply back into Responses items and stream events on the way in. Every item Claude produces also keeps the
 * original Anthropic content blocks under `anthropic`, so the next request can send them back unchanged
 * (thinking blocks and web search results have to be replayed exactly).
 */

type Item = any;
type Block = Anthropic.ContentBlockParam;

const STREAM_MAX_TOKENS = 32_000;
const PLAIN_MAX_TOKENS = 16_000;
/** How many times to continue a turn that Claude paused mid-way (long web searches). */
const MAX_CONTINUES = 3;

export function anthropicClient(opts: { apiKey: string; baseURL?: string; timeout: number }) {
  const client = new Anthropic({ apiKey: opts.apiKey, baseURL: opts.baseURL, timeout: opts.timeout });
  return {
    responses: {
      create: (body: any, reqOpts: { signal?: AbortSignal } = {}): Promise<any> =>
        body.stream ? Promise.resolve(streamResponse(client, body, reqOpts.signal)) : plainResponse(client, body, reqOpts.signal),
    },
  };
}

// ---------- request: Responses items → Anthropic messages ----------

const textOf = (content: any): string =>
  typeof content === 'string' ? content : Array.isArray(content) ? content.map((c: any) => c?.text ?? '').filter(Boolean).join('\n') : '';

function imageBlock(url: string): Anthropic.ImageBlockParam | null {
  const m = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.+)$/.exec(url ?? '');
  if (m) return { type: 'image', source: { type: 'base64', media_type: m[1] as any, data: m[2] } };
  if (/^https?:\/\//.test(url ?? '')) return { type: 'image', source: { type: 'url', url } };
  return null;
}

/** User-side content (a message or a tool result) as Anthropic blocks. */
function userBlocks(content: any): (Anthropic.TextBlockParam | Anthropic.ImageBlockParam)[] {
  if (typeof content === 'string') return content.trim() ? [{ type: 'text', text: content }] : [];
  if (!Array.isArray(content)) return [];
  const out: (Anthropic.TextBlockParam | Anthropic.ImageBlockParam)[] = [];
  for (const c of content) {
    if (c?.type === 'input_image') { const b = imageBlock(c.image_url); if (b) out.push(b); }
    else if (typeof c?.text === 'string' && c.text.trim()) out.push({ type: 'text', text: c.text });
  }
  return out;
}

/** Assistant-side blocks for one stored item: the original Claude blocks if we have them, otherwise a conversion. */
function assistantBlocks(it: Item): Block[] {
  if (Array.isArray(it?.anthropic)) return it.anthropic;
  if (it?.type === 'function_call') {
    let input: unknown = {};
    try { input = JSON.parse(it.arguments || '{}'); } catch { /* keep {} */ }
    return [{ type: 'tool_use', id: it.call_id, name: it.name, input }];
  }
  if (it?.type === 'message' || it?.role === 'assistant') {
    const text = textOf(it.content);
    return text.trim() ? [{ type: 'text', text }] : [];
  }
  return []; // reasoning or search items from another provider can't be replayed
}

export function toAnthropicRequest(body: any): { system: string; messages: Anthropic.MessageParam[] } {
  const system: string[] = [];
  const messages: Anthropic.MessageParam[] = [];
  const push = (role: 'user' | 'assistant', blocks: Block[]) => {
    if (!blocks.length) return;
    const last = messages[messages.length - 1];
    if (last?.role === role) (last.content as Block[]).push(...blocks);
    else messages.push({ role, content: [...blocks] });
  };

  const input: Item[] = Array.isArray(body.input) ? body.input : [{ role: 'user', content: String(body.input ?? '') }];
  input.forEach((it, i) => {
    if (it?.role === 'system' || it?.role === 'developer') {
      // The system prompt comes first; anything later is a notice in the conversation.
      if (i === 0) system.push(textOf(it.content));
      else push('user', [{ type: 'text', text: `[System notice] ${textOf(it.content)}` }]);
    } else if (it?.type === 'function_call_output') {
      const content = typeof it.output === 'string' ? it.output : userBlocks(it.output);
      push('user', [{ type: 'tool_result', tool_use_id: it.call_id, content: content.length ? content : '(no output)' } as Block]);
    } else if (it?.role === 'user' && it?.type !== 'message') {
      push('user', userBlocks(it.content));
    } else {
      push('assistant', assistantBlocks(it));
    }
  });

  for (const m of messages) {
    if (m.role !== 'user') continue;
    // Tool results must come before anything else in their message.
    const blocks = m.content as Block[];
    m.content = [...blocks.filter((b) => b.type === 'tool_result'), ...blocks.filter((b) => b.type !== 'tool_result')];
  }
  if (messages[0]?.role !== 'user') messages.unshift({ role: 'user', content: '(The conversation so far continues below.)' });
  if (messages[messages.length - 1]?.role !== 'user') messages.push({ role: 'user', content: 'Continue.' });
  return { system: system.join('\n\n'), messages };
}

function toAnthropicTools(tools: any[] | undefined, model: string): Anthropic.ToolUnion[] {
  const out: Anthropic.ToolUnion[] = [];
  for (const t of tools ?? []) {
    if (t?.type === 'function') out.push({ name: t.name, description: t.description, input_schema: t.parameters ?? { type: 'object', properties: {} } });
    else if (t?.type === 'web_search') {
      // Haiku takes the basic search tool; Sonnet and Opus the newer one that filters results.
      out.push(/haiku/i.test(model) ? { type: 'web_search_20250305', name: 'web_search', max_uses: 5 } : { type: 'web_search_20260209', name: 'web_search', max_uses: 5 });
    }
  }
  return out;
}

function params(body: any, maxTokens: number): Anthropic.MessageCreateParamsNonStreaming {
  const { system, messages } = toAnthropicRequest(body);
  const format = body.text?.format?.type === 'json_schema' ? { type: 'json_schema' as const, schema: body.text.format.schema } : undefined;
  const effort = body.reasoning?.effort;
  const tools = toAnthropicTools(body.tools, body.model);
  return {
    model: body.model,
    max_tokens: maxTokens,
    ...(system ? { system } : {}),
    messages,
    ...(tools.length ? { tools } : {}),
    // Cache the conversation so each step of a turn only pays full price for what's new.
    cache_control: { type: 'ephemeral' },
    output_config: { ...(effort ? { effort } : {}), ...(format ? { format } : {}) },
    ...(body.safety_identifier ? { metadata: { user_id: body.safety_identifier } } : {}),
  };
}

// ---------- response: Anthropic blocks → Responses items ----------

function citationsOf(blocks: any[]) {
  return blocks.flatMap((b) => (b.citations ?? []).filter((c: any) => c?.url).map((c: any) => ({ type: 'url_citation', url: c.url, title: c.title ?? c.url })));
}

/** Group a reply's blocks into Responses items. Runs of text become one message. */
export function toItems(content: any[], idPrefix: string): Item[] {
  const items: Item[] = [];
  let run: any[] = [];
  const closeRun = () => {
    if (!run.length) return;
    items.push(messageItem(run, `${idPrefix}_${items.length}`));
    run = [];
  };
  for (const b of content) {
    if (b.type === 'text') { run.push(b); continue; }
    closeRun();
    if (b.type === 'tool_use') items.push({ type: 'function_call', call_id: b.id, name: b.name, arguments: JSON.stringify(b.input ?? {}), anthropic: [b] });
    else if (b.type === 'thinking' || b.type === 'redacted_thinking') items.push({ type: 'reasoning', anthropic: [b] });
    else items.push({ type: 'web_search_call', anthropic: [b] }); // server tool use and its results
  }
  closeRun();
  return items;
}

function messageItem(blocks: any[], id: string): Item {
  return {
    type: 'message',
    id,
    role: 'assistant',
    content: [{ type: 'output_text', text: blocks.map((b) => b.text).join(''), annotations: citationsOf(blocks) }],
    anthropic: blocks,
  };
}

function usageOf(u: Anthropic.Usage | undefined) {
  const input = (u?.input_tokens ?? 0) + (u?.cache_read_input_tokens ?? 0) + (u?.cache_creation_input_tokens ?? 0);
  return { input_tokens: input, output_tokens: u?.output_tokens ?? 0, total_tokens: input + (u?.output_tokens ?? 0) };
}

function refusalError(msg: Anthropic.Message): Error {
  const why = (msg as any).stop_details?.explanation;
  return new Error(`Claude declined this request${why ? `: ${why}` : '.'}`);
}

// ---------- calls ----------

async function plainResponse(client: Anthropic, body: any, signal?: AbortSignal) {
  const msg = await client.messages.create(params(body, PLAIN_MAX_TOKENS), { signal });
  if (msg.stop_reason === 'refusal') throw refusalError(msg);
  const output = toItems(msg.content, msg.id);
  const output_text = msg.content.map((b: any) => (b.type === 'text' ? b.text : '')).join('');
  return { id: msg.id, model: msg.model, status: 'completed', output, output_text, usage: usageOf(msg.usage) };
}

/** Stream a reply as Responses-style events: output_item.added/done, output_text.delta and response.completed. */
async function* streamResponse(client: Anthropic, body: any, signal?: AbortSignal): AsyncGenerator<any> {
  const p = params(body, STREAM_MAX_TOKENS);
  const output: Item[] = [];
  const usage = { input_tokens: 0, output_tokens: 0, total_tokens: 0 };
  let id = '';

  for (let attempt = 0; attempt <= MAX_CONTINUES; attempt++) {
    const stream = client.messages.stream(p, { signal });
    let runStart: number | null = null; // index of the first text block in the current run
    const closeRun = function* (upTo: number) {
      if (runStart === null) return;
      const blocks = (stream.currentMessage?.content ?? []).slice(runStart, upTo);
      runStart = null;
      yield { type: 'response.output_item.done', item: messageItem(blocks, `${id}_${output.length}_live`) };
    };

    for await (const ev of stream) {
      if (ev.type === 'message_start') id ||= ev.message.id;
      else if (ev.type === 'content_block_start') {
        const b: any = ev.content_block;
        if (b.type === 'text') {
          if (runStart === null) { runStart = ev.index; yield { type: 'response.output_item.added', item: { type: 'message', role: 'assistant' } }; }
        } else {
          yield* closeRun(ev.index);
          if (b.type === 'server_tool_use') yield { type: 'response.output_item.added', item: { type: 'web_search_call' } };
        }
      } else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
        yield { type: 'response.output_text.delta', delta: ev.delta.text };
      }
    }
    const msg = await stream.finalMessage();
    yield* closeRun(msg.content.length);
    if (msg.stop_reason === 'refusal') throw refusalError(msg);

    output.push(...toItems(msg.content, `${msg.id}`));
    const u = usageOf(msg.usage);
    usage.input_tokens = u.input_tokens; // the latest call's prompt size is what matters for compaction
    usage.output_tokens += u.output_tokens;
    usage.total_tokens = usage.input_tokens + usage.output_tokens;

    // A long server-side search can pause the turn; send it back so Claude carries on where it stopped.
    if (msg.stop_reason !== 'pause_turn') break;
    p.messages = [...p.messages, { role: 'assistant', content: msg.content as Block[] }];
  }
  yield { type: 'response.completed', response: { id, status: 'completed', model: body.model, output, usage } };
}
