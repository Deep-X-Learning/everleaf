// Relay the exact wire response to the native CLI. Only public answer deltas
// are displayed; thinking, tool input and encrypted reasoning stay out of chat.
export class TruncatedTool extends Error {}
export async function readEvents(res,native,onText,tr,approve,onUsage){
 async function review(data,streamed=[]){
  if(!native)return;
  const output=Array.isArray(data.output)?data.output:[];
  const content=Array.isArray(data.content)?data.content:[];
  // A gateway can include both arrays. A final call may fill in an
  // empty item.added placeholder. Keep conflicting nonempty arguments.
  const items=new Map();
  for(const item of [...streamed,...output,...content]){
   if(!item)continue;
   const field=item.type==='custom_tool_call'?'input':'arguments';
   const value=item[field];
   if((item.type==='function_call'||item.type==='custom_tool_call')&&item.call_id&&!value&&
     output.some(final=>final?.type===item.type&&final.call_id===item.call_id&&
      final.name===item.name&&final[field]))continue;
   const key=item.call_id&&item.name&&typeof value==='string'
    ?[item.type,item.call_id,item.name,value]:item;
   items.set(JSON.stringify(key),item);
  }
  const calls=[...items.values()].filter(item=>item&&!['message','reasoning','text','thinking','redacted_thinking'].includes(item.type));
  const requests=calls.filter(item=>!['Read','Glob','Grep'].includes(item.name)).map(item=>({
   name:item.name||item.type,input:item.type==='custom_tool_call'?item.input??item:item.arguments??item.input??item
  }));
  if(requests.length)await approve(requests);
 }
 const failed=()=>Error(tr('Response interrupted. Please retry.','回复中断，请重试。'));
 function validate(data){
  if(!data||['failed','incomplete','cancelled'].includes(data.status)||data.type==='error')throw failed();
  // Validate before parsing tool arguments or asking for permission, even
  // when the provider answers a stream request with one JSON message.
  if(data.stop_reason==='max_tokens'&&data.content?.some(b=>b?.type==='tool_use')){
   throw new TruncatedTool(tr('Tool input exceeded the output limit. The incomplete command was not run.',
    '工具参数超出输出上限，未执行不完整的命令。'));
  }
 }
 if(res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='text/event-stream'){
  const raw=await res.text(),data=JSON.parse(raw);
  validate(data);
  onUsage?.(data.usage);
  await review(data);
  return native?raw:data;
 }
 const reader=res.body.getReader(),decoder=new TextDecoder();
 let pending='',raw='',result,complete=false;
 const blocks=[],args=[],output=[],thinkingStart=[];
 // Retain only public text for direct API replies. Native sessions use
 // their original wire transcript, and finished output items take priority.
 const answerParts=new Map();
 function completedOutput(final){
  const streamed=output.filter(Boolean);
  const items=final?.length?final:streamed;
  // A gateway may return just reasoning metadata or a message placeholder.
  // Never replace an explicit answer, refusal or tool call with earlier text.
  const placeholder=item=>item.type==='message'&&
   (item.content??[]).every(part=>part.type==='output_text'&&!part.text);
  if(native||items.some(item=>item.type!=='reasoning'&&!placeholder(item)))return items;
  const messages=streamed.filter(item=>item.type==='message'&&!placeholder(item));
  const metadata=items.filter(item=>item.type==='reasoning');
  if(messages.length)return [...metadata,...messages];
  if(!answerParts.size)return items;
  const content=[...answerParts.values()].filter(Boolean).map(text=>({type:'output_text',text}));
  return [...metadata,{type:'message',role:'assistant',content}];
 }
 function event(frame){
  const data=frame.split(/\r\n?|\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
  if(!data||data==='[DONE]')return;
  const e=JSON.parse(data),i=e.index;
  switch(e.type){
   case 'response.output_text.delta':
   case 'response.output_text.done':{
    const delta=e.type.endsWith('.delta');
    if(delta)onText(e.delta);
    if(!native){
     const key=[e.output_index??0,e.content_index??0].join(':');
     if(delta)answerParts.set(key,(answerParts.get(key)??'')+e.delta);
     else if(typeof e.text==='string')answerParts.set(key,e.text);
    }
    break;
   }
   case 'response.output_item.added':case 'response.output_item.done':output[e.output_index??output.length]=e.item;break;
   case 'response.custom_tool_call_input.delta':
   case 'response.custom_tool_call_input.done':
   case 'response.function_call_arguments.delta':
   case 'response.function_call_arguments.done':{
    const item=output[e.output_index];
    const custom=e.type.startsWith('response.custom_tool_call_input.');
    const field=custom?'input':'arguments';
    if(!item||item.type!==(custom?'custom_tool_call':'function_call')||
       (item.id&&e.item_id&&item.id!==e.item_id))throw failed();
    const append=e.type.endsWith('.delta');
    const value=append?e.delta:e[field];
    if(typeof value!=='string')throw failed();
    item[field]=append?(item[field]??'')+value:value;
    break;
   }
   case 'response.completed':
    result=e.response;
    result.output=completedOutput(result.output);
    complete=true;break;
   case 'message_start':result={...e.message,content:blocks};break;
   case 'content_block_start':
    blocks[i]=e.content_block;
    if(blocks[i].type==='thinking'){
     thinkingStart[i]=performance.now();
     onText.onThoughtStart?.(thinkingStart[i]);
    }
    if(blocks[i].type==='text'&&blocks[i].text)onText(blocks[i].text);
    break;
   case 'content_block_delta':
    if(e.delta.type==='text_delta'){
     blocks[i].text+=e.delta.text;onText(e.delta.text);
    }else if(e.delta.type==='input_json_delta')args[i]=(args[i]||'')+e.delta.partial_json;
    else if(e.delta.type==='thinking_delta')blocks[i].thinking+=e.delta.thinking;
    else if(e.delta.type==='signature_delta')blocks[i].signature=e.delta.signature;
    break;
   case 'content_block_stop':
    if(thinkingStart[i]!=null){
     onText.onThought?.(performance.now()-thinkingStart[i]);
     delete thinkingStart[i];
    }
    break;
   case 'message_delta':Object.assign(result,e.delta);result.usage={...result.usage,...e.usage};break;
   case 'message_stop':complete=true;break;
   case 'error':case 'response.failed':case 'response.cancelled':case 'response.incomplete':throw failed();
  }
 }
 try{
  while(true){
   const {value,done}=await reader.read();
   const chunk=decoder.decode(value,{stream:!done});
   if(native)raw+=chunk;
   pending+=chunk;
   // Stop at the terminal frame even when another event is coalesced
   // into this read. Preserve the original delimiters in the CLI transcript.
   let consumed=0;
   // CR, LF and CRLF are all valid SSE line endings. A trailing CR
   // may be the first byte of a split CRLF in the native transcript.
   const framed=!done&&pending.endsWith('\n\r')?pending.slice(0,-1):pending;
   for(const boundary of framed.matchAll(/(?:\r\n|\r(?!\n)|\n){2}/g)){
    event(pending.slice(consumed,boundary.index));
    consumed=boundary.index+boundary[0].length;
    if(complete)break;
   }
   pending=pending.slice(consumed);
   if(done){if(pending&&!complete)event(pending);break}
   if(complete){
    if(native&&pending)raw=raw.slice(0,-pending.length);
    reader.cancel().catch(()=>{});
    break;
   }
  }
  if(!complete||(!native&&!result))throw failed();
  validate(result);
  args.forEach((json,i)=>{if(json)blocks[i].input=JSON.parse(json)});
  onUsage?.(result?.usage);
  await review(result,output);
  return native?raw:result;
 }catch(error){reader.cancel().catch(()=>{});throw error}
 finally{reader.releaseLock()}
}
