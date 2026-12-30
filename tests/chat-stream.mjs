import assert from 'node:assert/strict';
import { readEvents } from '../payload/fast/tinyleaf/static/js/chat-stream.js';
import { format } from '../payload/fast/tinyleaf/static/js/chat-format.js';
const tr = (x) => x;
const text = [];
function stream(list) {
  const wire = list.map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join('');
  return new Response(wire, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
}
const timings = [];
const onText = Object.assign((t) => text.push(t), { onThought: (ms) => timings.push(ms) });
const data = await readEvents(
  stream([
    { type: 'message_start', message: { role: 'assistant' } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
    {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'thinking_delta', thinking: 'hidden' },
    },
    { type: 'content_block_stop', index: 0 },
    {
      type: 'content_block_start',
      index: 1,
      content_block: { type: 'tool_use', id: 't', name: 'read_file', input: {} },
    },
    {
      type: 'content_block_delta',
      index: 1,
      delta: { type: 'input_json_delta', partial_json: '{"path":' },
    },
    {
      type: 'content_block_delta',
      index: 1,
      delta: { type: 'input_json_delta', partial_json: '"a.tex"}' },
    },
    { type: 'content_block_stop', index: 1 },
    { type: 'message_delta', delta: { stop_reason: 'tool_use' } },
    { type: 'message_stop' },
  ]),
  false,
  onText,
  tr,
);
assert.equal(timings.length, 1);
assert(timings[0] >= 0);
assert.deepEqual(data.content[1].input, { path: 'a.tex' });
assert.deepEqual(text, []);
await assert.rejects(
  readEvents(
    stream([{ type: 'response.output_text.delta', delta: 'partial' }]),
    false,
    (t) => text.push(t),
    tr,
  ),
  /interrupted/,
);
assert.deepEqual(text, ['partial']);
const node = { classList: { add() {} }, querySelectorAll: () => [] };
const fence = String.fromCharCode(96).repeat(3);
format(
  node,
  '# Title\n\n**中文** $x_i$ \\(\\alpha\\)\n\n$$\\int_0^1 f(x)dx$$\n\n\\[\\frac12\\]\n\n\\begin{align}x&=2\\\\ y&=3\\end{align}\n\n' +
    fence +
    'latex\n\\section{Example} $x$\n' +
    fence +
    '\n<img src=x>\n[example](javascript:alert(1))',
  tr,
);
assert.equal(node.innerHTML.match(/class="katex"/g).length, 5);
assert.match(node.innerHTML, /hljs-keyword/);
assert.doesNotMatch(node.innerHTML, /<img|href="javascript/i);
console.log(
  'PASS tool assembly, interrupted stream, math delimiters, LaTeX source and HTML escaping',
);
for (const items of [
  [
    {
      type: 'response.output_item.done',
      output_index: 0,
      item: { type: 'function_call', name: 'exec_command', arguments: '{"cmd":"pwd"}' },
    },
    { type: 'response.completed', response: { output: [] } },
  ],
  [
    { type: 'message_start', message: {} },
    {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'tool_use', name: 'Edit', input: {} },
    },
    {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'input_json_delta', partial_json: '{"file_path":"main.tex"}' },
    },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_stop' },
  ],
]) {
  await assert.rejects(
    readEvents(
      stream(items),
      true,
      () => {},
      tr,
      (calls) => {
        assert.equal(calls.length, 1);
        assert.match(JSON.stringify(calls), /pwd|main.tex/);
        throw Error('declined');
      },
    ),
    /declined/,
  );
}
console.log('PASS declined native tool calls are not returned to CLI');

for (const native of [true, false]) {
  let usage;
  const response = stream([
    {
      type: 'message_start',
      message: { usage: { cache_read_input_tokens: 1234, cache_creation_input_tokens: 0 } },
    },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 30 } },
    { type: 'message_stop' },
  ]);
  const original = await response.clone().text();
  const reply = await readEvents(
    response,
    native,
    () => {},
    tr,
    null,
    (value) => (usage = value),
  );
  assert.equal(usage.cache_read_input_tokens, 1234);
  assert.equal(usage.cache_creation_input_tokens, 0);
  if (native) assert.equal(reply, original);
}
console.log('PASS Claude cache usage for streaming and unchanged CLI relay');

for (const native of [true, false]) {
  let approvals = 0;
  const read = data => readEvents(Response.json(data), native, () => {}, tr, () => approvals++);
  const tool = { type: 'tool_use', name: 'Edit', input: {} };
  await assert.rejects(read({ stop_reason: 'max_tokens', content: [tool] }), /output limit/);
  await assert.rejects(read({ status: 'incomplete', output: [tool] }), /interrupted/);
  assert.equal(approvals, 0);
  const valid = { stop_reason: 'tool_use', content: [tool] };
  assert.deepEqual(await read(valid), native ? JSON.stringify(valid) : valid);
  assert.equal(approvals, Number(native));
}

// A proxy may keep the HTTP stream open after the last protocol event.
// Do not wait for EOF or for cancellation of the upstream socket.
for (const native of [true, false]) {
  for (const frames of [
    [{type: 'message_start', message: {}}, {type: 'message_stop'}],
    [{type: 'response.completed', response: {output: []}}],
  ]) {
    let cancelled = false;
    const wire = frames.map(frame => 'data: ' + JSON.stringify(frame) + '\r\n\r\n').join('');
    const response = new Response(new ReadableStream({
      start(controller) {
        const bytes = new TextEncoder().encode(wire);
        controller.enqueue(bytes.slice(0, -1));
        controller.enqueue(bytes.slice(-1));
      },
      cancel() { cancelled = true; return new Promise(() => {}); },
    }), { headers: { 'Content-Type': 'text/event-stream' } });
    let timer;
    try {
      const reply = await Promise.race([
        readEvents(response, native, () => {}, tr),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('Waiting for EOF after terminal event')), 1000);
        }),
      ]);
      assert.equal(cancelled, true);
      if (native) assert.equal(reply, wire);
    } finally { clearTimeout(timer); }
  }
}
