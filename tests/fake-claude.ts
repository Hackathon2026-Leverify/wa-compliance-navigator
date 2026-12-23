import { createServer, type Server } from 'node:http';
/** Stands in for api.anthropic.com in tests. It records each request, so tests can check what leaves the server. */
export async function fakeClaude(port = 0): Promise<{ url: string; calls: any[]; server: Server }> {
  const calls: any[] = [];
  const server = createServer(async (q, s) => {
    if (q.url === '/calls') { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(calls)); return; }
    let t = ''; for await (const x of q) t += x; const body = JSON.parse(t); calls.push(body);
    const last = JSON.stringify(body.messages.at(-1).content);
    if (last.includes('OVERLOAD')) { s.writeHead(429, { 'content-type': 'application/json' }); s.end('{"type":"error","error":{"type":"rate_limit_error","message":"slow down"}}'); return; }
    const base = { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
    if (!body.stream) { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ ...base, stop_reason: 'end_turn', content: [{ type: 'web_search_tool_result', tool_use_id: 'x', content: [{ type: 'web_search_result', url: 'https://dor.wa.gov/live-page', title: 'DOR notice', encrypted_content: '' }, { type: 'web_search_result', url: 'https://taxblog.example/x', title: 'Blog', encrypted_content: '' }] }, { type: 'text', text: 'Retailing is 0.5% for 2027 (https://dor.wa.gov/live-page).' }] })); return; }
    s.setHeader('content-type', 'text/event-stream'); const ev = (type: string, d: object) => s.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
    ev('message_start', { message: { ...base, content: [], stop_reason: null } }); ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    for (const text of ['Yes. The rate is **0.5%**, ', 'see [DOR](https://dor.wa.gov/live-page) and [bad](https://taxblog.example/x).']) ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
    ev('content_block_stop', { index: 0 }); ev('message_delta', { delta: { stop_reason: last.includes('REFUSE') ? 'refusal' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 9 } }); ev('message_stop', {}); s.end();
  });
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', r)); return { url: `http://127.0.0.1:${(server.address() as any).port}`, calls, server };
}
