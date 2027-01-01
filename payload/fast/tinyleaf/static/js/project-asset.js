// A project figure has its own document and lifetime, separate from the build.
export const isFigure=path=>/\.(pdf|png|jpe?g|gif|svg|webp|bmp|tiff?|ico)$/i.test(path);

// The output endpoint serves binary data, figures and PDFs. Never save
// a partial response or a login/error page under a project filename.
export function assetBlob(response){
 const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 if(response.status!==200||!(type==='application/octet-stream'||type==='application/pdf'||type?.startsWith('image/')))throw Error();
 return response.blob();
}

export function assetPane(path,load,pdfjs,label,error){
 const pane=document.createElement('div');
 pane.className='editor-tab-pane project-asset';
 pane.dataset.path=path;
 const stop=new AbortController();
 let url,task;
 pane.dispose=()=>{
  stop.abort();
  if(url)URL.revokeObjectURL(url);
  task?.destroy().catch(()=>{});
 };
 async function render(){
  const response=await load(stop.signal);
  const blob=await assetBlob(response);
  if(stop.signal.aborted)return;
  const link=document.createElement('a');
  link.className='asset-download';
  link.download=path.split('/').pop();
  link.href=url=URL.createObjectURL(blob);
  link.textContent=label;
  pane.append(link);
  if(!/\.pdf$/i.test(path)){
   const img=new Image();
   img.alt=path;
   img.src=url;
   await img.decode();
   if(!stop.signal.aborted)pane.append(img);
   return;
  }
  const data=await blob.arrayBuffer();
  if(stop.signal.aborted)return;
  task=pdfjs.getDocument({data,isEvalSupported:false});
  const doc=await task.promise;
  const page=await doc.getPage(1);
  if(stop.signal.aborted)return;
  const bounds=page.getViewport({scale:1});
  const viewport=page.getViewport({scale:2400/Math.max(bounds.width,bounds.height)});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);
  canvas.height=Math.ceil(viewport.height);
  canvas.ariaLabel=path;
  await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
  if(!stop.signal.aborted)pane.append(canvas);
 }
 render().catch(()=>{
  if(stop.signal.aborted)return;
  const note=document.createElement('p');
  note.textContent=error;pane.append(note);
 }).finally(()=>{if(task&&!stop.signal.aborted)task.destroy().catch(()=>{});task=null});
 return pane;
}
