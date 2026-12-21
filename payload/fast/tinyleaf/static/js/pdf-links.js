// Destination names and page references are stable across zooms, but not recompiles.
const indices=new WeakMap();
function linkIndex(doc,pages){
  if(indices.has(doc))return indices.get(doc);
  const refs=new Map();
  pages.forEach(({ref},i)=>{if(ref)refs.set(ref.num,i)});
  const index={refs,names:null,annotations:new WeakMap()};
  indices.set(doc,index);
  doc.getDestinations().then(names=>{index.names=names}).catch(()=>{});
  return index;
}

export function pdfLinks(doc,pages,container,current,onError){
  const index=linkIndex(doc,pages);
  const {refs,annotations}=index;
  const installed=new WeakMap();
  let sequence=0;
  async function follow(target){
    const ticket=++sequence;
    try{
      const dest=typeof target==='string'
        ? index.names?.[target] ?? await doc.getDestination(target) : target;
      if(!Array.isArray(dest))throw Error('Missing destination');
      const ref=dest[0];
      const i=Number.isInteger(ref)?ref:refs.get(ref?.num) ?? await doc.getPageIndex(ref);
      if(!current()||ticket!==sequence)return;
      const page=pages[i],wrapper=container.children[i];
      const canvas=wrapper.querySelector('canvas');
      const viewport=page.getViewport({scale:Number(canvas.dataset.scale)});
      const kind=dest[1]?.name;
      const [left,,,top]=page.view;
      let x=left,y=top;
      if(kind==='XYZ'||kind==='FitR'){
        x=dest[2]??left;
        y=(kind==='FitR'?dest[5]:dest[3])??top;
      }else if(kind==='FitH'||kind==='FitBH')y=dest[2]??top;
      else if(kind==='FitV'||kind==='FitBV')x=dest[2]??left;
      const [px,py]=viewport.convertToViewportPoint(x,y);
      const pane=container.getBoundingClientRect(),rect=canvas.getBoundingClientRect();
      const height=container.clientHeight;
      const point=Math.min(rect.height,Math.max(0,py));
      // Figure anchors commonly sit on the caption below the illustration.
      // Keep the destination page at the viewport centre even near page breaks.
      const ratio=/^figure[.*:]/i.test(target) ? .68 : /^cite[.:]/i.test(target) ? .28 : .45;
      const offset=rect.height<=height ? (rect.height-height)/2
        : Math.min(rect.height-height,Math.max(0,point-height*ratio));
      const horizontal=rect.left-pane.left+px;
      const shift=horizontal<12||horizontal>container.clientWidth-12
        ? horizontal-container.clientWidth*.25 : 0;
      container.scrollTo({top:container.scrollTop+rect.top-pane.top+offset,
        left:container.scrollLeft+shift,behavior:'instant'});
      document.getElementById('pdf-page-input').value=i+1;
      container.focus({preventScroll:true});
      if(!canvas.task)canvas.paint();
      container.querySelector('.pdf-destination')?.remove();
      const mark=document.createElement('div');
      mark.className='pdf-destination';
      mark.style.top=Math.min(Math.max(0,rect.height-18),point)+'px';
      wrapper.append(mark);
      setTimeout(()=>mark.remove(),1400);
    }catch{if(current()&&ticket===sequence)onError()}
  }

  function add(page,viewport,wrapper){
    if(installed.has(wrapper))return installed.get(wrapper);
    if(!annotations.has(page))annotations.set(page,page.getAnnotations({intent:'display'}));
    const job=annotations.get(page).then(items=>{
      if(current()&&wrapper.isConnected)install(items,viewport,wrapper);
    }).catch(err=>{
      annotations.delete(page);
      installed.delete(wrapper);
      if(current())console.warn('PDF links:',err.message);
    });
    installed.set(wrapper,job);
    return job;
  }
  function install(annotations,viewport,wrapper){
    const fragment=document.createDocumentFragment();
    for(const {subtype,rect,url,dest} of annotations){
      if(subtype!=='Link'||!rect)continue;
      const a=document.createElement('a');
      if(url){
        let parsed;
        try{parsed=new URL(url)}catch{continue}
        if(!['https:','http:','mailto:'].includes(parsed.protocol))continue;
        a.href=parsed.href;
        a.target='_blank';
        a.rel='noopener noreferrer';
        a.title=parsed.href;
      }else if(dest){
        a.href='#';
        a.dataset.destination=typeof dest==='string'?dest:'';
        a.setAttribute('aria-label',typeof dest==='string'?dest:'PDF reference');
        a.onclick=e=>{e.preventDefault();follow(dest)};
      }else continue;
      const [x1,y1,x2,y2]=viewport.convertToViewportRectangle(rect);
      const x=Math.max(0,Math.min(x1,x2)),y=Math.max(0,Math.min(y1,y2));
      const w=Math.min(viewport.width,Math.max(x1,x2))-x;
      const h=Math.min(viewport.height,Math.max(y1,y2))-y;
      if(!(w>0&&h>0))continue;
      a.className='pdf-link';
      Object.assign(a.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      fragment.append(a);
    }
    wrapper.append(fragment);
    wrapper.linksReady?.();
  }
  // A fast scroll can expose a bitmap before its annotations arrive. Preserve
  // that first click in page coordinates, without interfering with text drags.
  function watch(page,viewport,wrapper){
    const onClick=async e=>{
      if(e.detail!==1 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey ||
         !window.getSelection()?.isCollapsed)return;
      const rect=wrapper.getBoundingClientRect();
      const x=e.clientX-rect.left,y=e.clientY-rect.top;
      const ticket=++sequence;
      await add(page,viewport,wrapper);
      if(ticket!==sequence || !current() || !wrapper.isConnected)return;
      const box=wrapper.getBoundingClientRect();
      for(const link of wrapper.querySelectorAll('a[data-destination]')){
        const r=link.getBoundingClientRect();
        if(x>=r.left-box.left && x<=r.right-box.left &&
           y>=r.top-box.top && y<=r.bottom-box.top){
          link.click();
          break;
        }
      }
    };
    wrapper.addEventListener('click',onClick);
    wrapper.linksReady=()=>{
      wrapper.removeEventListener('click',onClick);
      delete wrapper.linksReady;
    };
  }
  // Limit background work so the visible page can jump the queue.
  async function prepare(){
    for(let i=0;i<pages.length && current();i+=4){
      const batch=pages.slice(i,i+4).map((page,j)=>{
        const wrapper=container.children[i+j];
        const scale=Number(wrapper.querySelector('canvas').dataset.scale);
        return add(page,page.getViewport({scale}),wrapper);
      });
      await Promise.all(batch);
      await new Promise(resolve=>setTimeout(resolve,12));
    }
  }
  return {add,prepare,watch};
}
