// A single modal protects against overlapping requests and accidental approvals.
window.everConfirm = function everConfirm(message, action, {danger=false,title=action,signal}={}) {
  const previous=document.querySelector('dialog.ever-confirm');
  if(signal?.aborted || previous?.open)return Promise.resolve(false);
  // close() clears open immediately but dispatches close on a later task.
  // Detach the old IDs now. Its own listener still resolves the prior request.
  previous?.remove();
  const zh=document.documentElement.lang.startsWith('zh');
  const dialog=document.createElement('dialog');
  dialog.className='ever-confirm';
  dialog.setAttribute('aria-labelledby','ever-confirm-title');
  dialog.setAttribute('aria-describedby','ever-confirm-message');
  dialog.innerHTML=`
    <div class="confirm-top">
      <h2 id="ever-confirm-title"></h2>
      <button type="button" class="confirm-close">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div id="ever-confirm-message"></div>
    <div class="confirm-actions">
      <button type="button" autofocus class="confirm-cancel"></button>
      <button type="button" class="confirm-accept"></button>
    </div>`;
  const [close,cancel,accept]=dialog.querySelectorAll('button');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('#ever-confirm-message').textContent=message;
  close.ariaLabel=zh?'关闭':'Close';
  cancel.textContent=zh?'取消':'Cancel';
  accept.textContent=action;
  accept.classList.toggle('destructive',danger);
  return new Promise(resolve=>{
    const dismiss=()=>dialog.close();
    close.onclick=cancel.onclick=dismiss;
    accept.onclick=()=>dialog.close('accept');
    dialog.addEventListener('keydown',event=>event.stopPropagation());
    dialog.addEventListener('close',()=>{
      signal?.removeEventListener('abort',dismiss);
      dialog.remove();
      resolve(dialog.returnValue==='accept'&&!signal?.aborted);
    },{once:true});
    document.body.append(dialog);
    dialog.showModal();
    signal?.addEventListener('abort',dismiss,{once:true});
  });
};
