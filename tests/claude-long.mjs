import assert from 'node:assert/strict';
import { webProvider } from '../payload/fast/tinyleaf/static/js/web-provider.js';
globalThis.document = { documentElement: { dataset: {} } };
globalThis.localStorage = { removeItem() {} };
const provider = webProvider('claude');
await provider.save({ token: 'fake' });
const calls = [],
  queue = [];
globalThis.fetch = async (url, opts) => {
  calls.push(JSON.parse(opts.body));
  const [text, stop_reason, tool] = queue.shift();
  const events = [
    { type: 'message_start', message: {} },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text } },
    ...(tool
      ? [
          { type: 'content_block_start', index: 1, content_block: tool },
          {
            type: 'content_block_delta',
            index: 1,
            delta: {
              type: 'input_json_delta',
              partial_json: stop_reason === 'max_tokens' ? '{"path":' : '{"path":"main.tex"}',
            },
          },
          { type: 'content_block_stop', index: 1 },
        ]
      : []),
    { type: 'message_delta', delta: { stop_reason } },
    { type: 'message_stop' },
  ];
  return new Response(events.map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join(''), {
    headers: { 'content-type': 'text/event-stream' },
  });
};
const controller = new AbortController();
let streamed = '',
  authorized = 0,
  executed = 0;
const agent = {
  tools: [],
  check() {},
  authorize() {
    authorized++;
  },
  execute() {
    executed++;
    return {};
  },
};
const chat = (a = null) =>
  provider.chat(
    'claude-sonnet-4-6',
    'survey',
    controller.signal,
    (x) => x,
    a,
    (t) => (streamed += t),
  );
const tool = { type: 'tool_use', name: 'read_file', input: {}, id: 'read' };
queue.push(['', 'tool_use', tool], ['多视', 'max_tokens'], ['图', 'end_turn']);
assert.equal((await chat(agent)).reply, '多视图');
assert.equal(streamed, '多视图');
assert.equal(authorized, 2);
assert.equal(calls[0].max_tokens, 16384);
assert.equal(calls[2].messages.at(-2).content, '多视');
assert.equal(calls[2].tools, undefined);
queue.push(['a', 'max_tokens'], ['b', 'end_turn']);
assert.equal((await chat()).reply, 'ab');
queue.push(['a', 'max_tokens'], ['b', 'max_tokens']);
await assert.rejects(chat(), /output limit/);
queue.push(['partial', 'max_tokens', tool], ['partial', 'max_tokens', tool]);
await assert.rejects(chat(agent), /Tool input/);
assert.equal(executed, 1);
queue.push(['partial', 'max_tokens']);
await assert.rejects(
  chat({
    ...agent,
    authorize() {
      throw Error('revoked');
    },
  }),
  /revoked/,
);
const edit = { ...tool, name: 'Edit' };
queue.push(['first attempt', 'max_tokens', edit], ['retry', 'tool_use', edit]);
let visible = 'previous turn: ';
const write = (text) => { visible += text; };
write.checkpoint = () => {
  const before = visible;
  return () => { visible = before; };
};
let reviewed = 0;
const wire = await provider.relay(
  'claude-sonnet-4-6',
  { payload: { stream: true, messages: [], max_tokens: 8192 } },
  controller.signal,
  (x) => x,
  write,
  (reqs) => {
    reviewed++;
    assert.deepEqual(reqs, [{ name: 'Edit', input: { path: 'main.tex' } }]);
  },
  null,
  null,
  [],
  {},
  agent.authorize,
);
assert.match(wire, /tool_use/);
assert.equal(reviewed, 1);
assert.equal(visible, 'previous turn: retry');
assert.equal(calls.at(-1).max_tokens, 32768);
controller.abort();
await assert.rejects(chat(), /abort/i);
assert.equal(calls.length, 12);
console.log('PASS Claude long responses, continuation, limits, tool and permission checks');
