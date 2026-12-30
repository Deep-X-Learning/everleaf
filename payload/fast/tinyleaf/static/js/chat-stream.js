// Relay the exact wire response to the native CLI. Only public answer deltas
// are displayed; thinking, tool input and encrypted reasoning stay out of chat.
export class TruncatedTool extends Error {}
export async function readEvents(res,native,onText,tr,approve,onUsage){
 async function review(items){
  if(!native)return;
  const calls=items.filter(item=>item&&!['message','reasoning','text','thinking','redacted_thinking'].includes(item.type));
  const requests=calls.filter(item=>!['Read','Glob','Grep'].includes(item.name)).map(item=>({
   name:item.name||item.type,input:item.arguments??item.input??item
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
 if(!res.headers.get('content-type')?.includes('text/event-stream')){
  const raw=await res.text(),data=JSON.parse(raw);
  validate(data);
  onUsage?.(data.usage);
  await review(data.content||data.output||[]);
  return native?raw:data;
 }
 const reader=res.body.getReader(),decoder=new TextDecoder();
 let pending='',raw='',result,complete=false;
 const blocks=[],args=[],output=[],thinkingStart=[];
 function event(frame){
  const data=frame.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
  if(!data||data==='[DONE]')return;
  const e=JSON.parse(data),i=e.index;
  switch(e.type){
   case 'response.output_text.delta':onText(e.delta);break;
   case 'response.output_item.added':case 'response.output_item.done':output[e.output_index??output.length]=e.item;break;
   case 'response.completed':
    result=e.response;
    if(!result.output?.length)result.output=output;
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
   for(const boundary of pending.matchAll(/\r?\n\r?\n/g)){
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
  if(native){
   // Codex reports the same call in item.done and response.completed.
   // Ignore metadata order but keep different arguments or distinct IDs.
   const calls=new Map();
   for(const item of [...output,...(result.output||[])]){
    if(!item)continue;
    const key=item.call_id&&item.name&&typeof item.arguments==='string'
     ?[item.type,item.call_id,item.name,item.arguments]:item;
    calls.set(JSON.stringify(key),item);
   }
   await review(result.content||[...calls.values()]);
  }
  return native?raw:result;
 }catch(error){reader.cancel().catch(()=>{});throw error}
 finally{reader.releaseLock()}
}
