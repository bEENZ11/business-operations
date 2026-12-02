// A tiny stand-in for Anthropic's Messages API, so tests can run the whole agent loop with no key and no cost.
// Same behaviour as fake-openrouter.mjs, based on the last user message:
// - after a tool result: replies "Done: <tool output>"
// - text containing "save": calls save_file (with a thinking block first, which must be sent back next time)
// - text containing "demo": calls demo_send_message (an app tool that needs approval)
// - anything else: replies "Hello! You said: <text>"
import http from 'node:http';

export function startFakeAnthropic() {
  const requests = [];
  let n = 0;
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (req.method !== 'POST' || !req.url.endsWith('/v1/messages')) { res.writeHead(404).end(); return; }
    const body = JSON.parse(raw || '{}');
    requests.push({ url: req.url, headers: req.headers, body });
    const last = body.messages?.at(-1);
    const blocks = typeof last?.content === 'string' ? [{ type: 'text', text: last.content }] : last?.content ?? [];
    const toolResult = blocks.find((b) => b.type === 'tool_result');
    const userText = blocks.filter((b) => b.type === 'text').map((b) => b.text).join(' ');
    const k = ++n;
    let content;
    let stop = 'end_turn';
    if (toolResult) {
      const out = typeof toolResult.content === 'string' ? toolResult.content : JSON.stringify(toolResult.content);
      content = [{ type: 'text', text: `Done: ${out}` }];
    } else if (/save/i.test(userText)) {
      content = [
        { type: 'thinking', thinking: '', signature: `sig_${k}` },
        { type: 'tool_use', id: `toolu_${k}`, name: 'save_file', input: { filename: 'smoke-test.md', content: '# Smoke test\nSaved by the fake model.' } },
      ];
      stop = 'tool_use';
    } else if (/demo/i.test(userText)) {
      content = [{ type: 'tool_use', id: `toolu_${k}`, name: 'demo_send_message', input: { to: 'mrs.jones@example.com', text: 'Your quote is attached.' } }];
      stop = 'tool_use';
    } else {
      content = [{ type: 'text', text: `Hello! You said: ${userText}` }];
    }
    const usage = { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    const message = { id: `msg_${k}`, type: 'message', role: 'assistant', model: body.model, content, stop_reason: stop, stop_sequence: null, usage };

    if (!body.stream) {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(message));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    send('message_start', { message: { ...message, content: [], stop_reason: null, usage: { ...usage, output_tokens: 0 } } });
    content.forEach((b, index) => {
      if (b.type === 'text') {
        send('content_block_start', { index, content_block: { type: 'text', text: '' } });
        for (const word of b.text.split(/(?<= )/)) send('content_block_delta', { index, delta: { type: 'text_delta', text: word } });
      } else if (b.type === 'thinking') {
        send('content_block_start', { index, content_block: { type: 'thinking', thinking: '', signature: '' } });
        send('content_block_delta', { index, delta: { type: 'signature_delta', signature: b.signature } });
      } else if (b.type === 'tool_use') {
        send('content_block_start', { index, content_block: { ...b, input: {} } });
        send('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } });
      }
      send('content_block_stop', { index });
    });
    send('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: usage.output_tokens } });
    send('message_stop', {});
    res.end();
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, requests, url: `http://127.0.0.1:${server.address().port}` })));
}
