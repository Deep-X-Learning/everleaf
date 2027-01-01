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

// The final response may serialize an already completed function in a
// different property order. Review it once, retaining distinct call IDs.
{
  const one = { type: 'function_call', call_id: 'one', name: 'shell', arguments: 'pwd' };
  const other = { ...one, call_id: 'two' };
  const final = { name: 'shell', arguments: 'pwd', type: 'function_call', call_id: 'one' };
  let seen;
  await readEvents(stream([
    { type: 'response.output_item.done', output_index: 0, item: one },
    { type: 'response.completed', response: { output: [final, other] } },
  ]), true, () => {}, tr, requests => { seen = requests; });
  assert.equal(seen.length, 2);
}

// A proxy may deliver a final event and a trailing frame in one read.
// The visible answer and CLI transcript must end at the same boundary
// regardless of chunking or UTF-8 splits.
for(const ending of ['\n\n','\r\n\r\n']){
  const frame=e=>'data: '+JSON.stringify(e)+ending;
  const wire=frame({type:'response.output_text.delta',delta:'正文'})+
    frame({type:'response.completed',response:{output:[]}});
  const bytes=new TextEncoder().encode(wire+frame({type:'response.output_text.delta',delta:'unexpected'}));
  for(const split of [1,bytes.indexOf(0xe6)+1,bytes.length-1,bytes.length]){
    const result=[];
    const res=new Response(new ReadableStream({start(c){
      c.enqueue(bytes.slice(0,split));c.enqueue(bytes.slice(split));c.close();
    }}),{headers:{'content-type':'text/event-stream'}});
    const raw=await readEvents(res,true,t=>result.push(t),tr);
    assert.deepEqual(result,['正文']);
    assert.equal(raw,wire);
  }
}

// Some gateways include an empty content array alongside Codex output.
// Both formats must still present the exact tool arguments for review.
{
  const call={type:'function_call',call_id:'cmd1',name:'shell',arguments:'{"cmd":"pwd"}'};
  const payload={content:[],output:[call]};
  const expected=[{name:'shell',input:call.arguments}];
  for(const res of [Response.json(payload),stream([{type:'response.completed',response:payload}])]){
    const seen=[];
    await readEvents(res,true,()=>{},tr,requests=>seen.push(...requests));
    assert.deepEqual(seen,expected);
  }
  const added={type:'response.output_item.added',output_index:0,item:{...call,arguments:''}};
  for(const frames of [
    [added,{type:'response.completed',response:{output:[call]}}],
    [added,{type:'response.function_call_arguments.delta',output_index:0,delta:'{"cmd":'},
      {type:'response.function_call_arguments.delta',output_index:0,delta:'"pwd"}'},
      {type:'response.completed',response:{output:[]}}],
    [added,{type:'response.function_call_arguments.done',output_index:0,arguments:call.arguments},
      {type:'response.completed',response:{output:[]}}]
  ]){
    const seen=[];
    const response=stream(frames);
    response.headers.set('content-type','Text/Event-Stream; charset=UTF-8');
    await readEvents(response,true,()=>{},tr,requests=>seen.push(...requests));
    assert.deepEqual(seen,expected);
  }
}
console.log('PASS Codex reviews streamed arguments once even with an empty content field');

{
  const patch='*** Begin Patch\n*** Update File: 章节.tex\n@@\n-old\n+new\n*** End Patch';
  const item={type:'custom_tool_call',id:'item1',name:'apply_patch',call_id:'tool1',input:''};
  const start={type:'response.output_item.added',output_index:0,item};
  const frames=[start,...[patch.slice(0,17),patch.slice(17)].map(delta=>({
    type:'response.custom_tool_call_input.delta',item_id:item.id,output_index:0,delta
  }))];
  const done={type:'response.custom_tool_call_input.done',item_id:item.id,output_index:0,input:patch};
  const complete=output=>({type:'response.completed',response:{output}});
  const final={...item,input:patch};
  for(const events of [[...frames,complete([])],[start,done,complete([])],[start,complete([final])],
    [...frames,done,complete([final])]]){
    const seen=[];
    const res=stream(events);
    const wire=await res.clone().text();
    assert.equal(await readEvents(res,true,()=>{},tr,items=>seen.push(...items)),wire);
    assert.deepEqual(seen,[{name:'apply_patch',input:patch}]);
  }
  await assert.rejects(readEvents(stream([start,{...done,item_id:'other'},complete([])]),
    true,()=>{},tr,assert.fail),/interrupted/);
  await assert.rejects(readEvents(stream([...frames,complete([])]),true,()=>{},tr,
    ()=>{throw Error('declined')}),/declined/);
}
console.log('PASS Codex patch tool review keeps the complete input and respects cancellation');

// Some compatible servers send the answer only as deltas and leave the
// terminal output empty. A completed reply still needs a value for history.
{
  const {webProvider}=await import('../payload/fast/tinyleaf/static/js/web-provider.js');
  globalThis.document={documentElement:{dataset:{}}};
  globalThis.localStorage={removeItem(){}};
  const provider=webProvider('codex');
  await provider.save({token:'fake'});
  const deltas=['正文',' 📚'].map(delta=>({type:'response.output_text.delta',output_index:1,content_index:0,delta}));
  const completed={type:'response.completed',response:{output:[]}};
  const message=text=>({type:'message',role:'assistant',content:[{type:'output_text',text}]});
  const run=async frames=>{
    globalThis.fetch=async()=>stream(frames);
    const visible=[];
    const result=await provider.chat('gpt-test','summary',new AbortController().signal,tr,null,t=>visible.push(t));
    assert.equal(visible.join(''),'正文 📚');
    return result.reply;
  };
  assert.equal(await run([...deltas,completed]),'正文 📚');
  assert.equal(await run([
    {type:'response.output_item.added',output_index:1,item:{type:'message',role:'assistant',content:[]}},
    ...deltas,{type:'response.output_text.done',output_index:1,content_index:0,text:'正文 📚'},completed
  ]),'正文 📚');
  const reasoning={type:'reasoning',id:'r',summary:[]};
  for(const output of [[reasoning],[reasoning,message('')]]){
    assert.equal(await run([...deltas,{...completed,response:{output}}]),'正文 📚');
  }
  const refusal={type:'message',content:[{type:'refusal',refusal:'declined'}]};
  await assert.rejects(run([...deltas,{...completed,response:{output:[refusal]}}]),/No text response/);
  assert.equal(await run([...deltas,{type:'response.output_item.done',output_index:1,item:message('done')},
    {...completed,response:{output:[reasoning]}}]),'done');
  assert.equal(await run([...deltas,{...completed,response:{output:[message('final')]}}]),'final');
  await assert.rejects(run(deltas),/interrupted/);
  await assert.rejects(run([...deltas,{type:'response.incomplete'}]),/interrupted/);
  console.log('PASS completed Codex deltas survive empty terminal output without accepting interrupted replies');
}

// A proxy may delimit SSE lines with bare CR. Splitting a CRLF across
// network reads must never turn one line ending into a blank event.
for (const end of ['\r', '\n', '\r\n']) {
  const wire = [
    ': keepalive', '', 'event: response.output_text.delta',
    'data: {"type":"response.output_text.delta",', 'data: "delta":"文🌱"}', '',
    'data: {"type":"response.completed","response":{"output":[]}}', '', ''
  ].join(end);
  const bytes = new TextEncoder().encode(wire);
  for (const native of [true, false]) {
    const res = new Response(new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        if (end !== '\r') controller.close();
      }
    }), { headers: { 'content-type': 'text/event-stream' } });
    const seen = [];
    const reply = await readEvents(res, native, part => seen.push(part), tr);
    assert.deepEqual(seen, ['文🌱']);
    if (native) assert.equal(reply, wire);
    else assert.equal(reply.output[0].content[0].text, '文🌱');
  }
}
console.log('PASS SSE line endings and split multibyte text preserve the native transcript');
