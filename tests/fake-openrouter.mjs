// A tiny stand-in for OpenRouter's Responses API, so tests can run the whole agent loop with no key and no cost.
// Behaviour, based on the last thing in the request:
// - after a tool result: replies "Done: <tool output>"
// - a user message containing "save": calls save_file
// - a user message containing "demo": calls demo_send_message (an app tool that needs approval)
// - anything else: replies "Hello! You said: <text>"
import http from 'node:http';

export function startFakeOpenRouter() {
  const requests = [];
  let n = 0;
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (req.method !== 'POST' || !req.url.endsWith('/responses')) { res.writeHead(404).end(); return; }
    const body = JSON.parse(raw || '{}');
    requests.push({ url: req.url, headers: req.headers, body });
    const input = body.input ?? [];
    const last = input[input.length - 1];
    const lastUser = [...input].reverse().find((i) => i.role === 'user');
    const userText = typeof lastUser?.content === 'string' ? lastUser.content : '';
    const id = `resp_${++n}`;
    let output;
    if (last?.type === 'function_call_output') {
      output = [message(`Done: ${typeof last.output === 'string' ? last.output : JSON.stringify(last.output)}`)];
    } else if (/save/i.test(userText)) {
      output = [call('save_file', { filename: 'smoke-test.md', content: '# Smoke test\nSaved by the fake model.' })];
    } else if (/demo/i.test(userText)) {
      output = [call('demo_send_message', { to: 'mrs.jones@example.com', text: 'Your quote is attached.' })];
    } else {
      output = [message(`Hello! You said: ${userText}`)];
    }
    const response = { id, object: 'response', status: 'completed', model: body.model, output, usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120 } };

    if (!body.stream) {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(response));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    let seq = 0;
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, sequence_number: seq++, ...data })}\n\n`);
    send('response.created', { response: { ...response, status: 'in_progress', output: [] } });
    output.forEach((item, i) => {
      send('response.output_item.added', { output_index: i, item: { ...item, status: 'in_progress' } });
      if (item.type === 'message') {
        for (const word of item.content[0].text.split(/(?<= )/)) send('response.output_text.delta', { item_id: item.id, output_index: i, content_index: 0, delta: word });
      }
      send('response.output_item.done', { output_index: i, item });
    });
    send('response.completed', { response });
    res.end();
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, requests, url: `http://127.0.0.1:${server.address().port}/api/v1` })));
}

let ids = 0;
function message(text) {
  return { type: 'message', id: `msg_${++ids}`, role: 'assistant', status: 'completed', content: [{ type: 'output_text', text, annotations: [] }] };
}
function call(name, args) {
  const k = ++ids;
  return { type: 'function_call', id: `fc_${k}`, call_id: `call_${k}`, name, arguments: JSON.stringify(args), status: 'completed' };
}
