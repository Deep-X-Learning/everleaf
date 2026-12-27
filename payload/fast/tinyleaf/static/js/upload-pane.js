async function collectEntry(entry, prefix, result) {
  const path = prefix + entry.name;
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
    result.push({file, path});
    return;
  }
  const reader = entry.createReader();
  // A single read can return only the first batch of a large directory.
  while (true) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) break;
    for (const child of batch) await collectEntry(child, path + '/', result);
  }
}

function selectedFiles(files) {
  return Array.from(files, file => ({file, path: file.webkitRelativePath || file.name}));
}

async function transferredFiles(data) {
  // Capture all handles while the browser still grants access to the transfer.
  const items = Array.from(data.items || []).filter(item => item.kind === 'file');
  if (!items.length) return selectedFiles(data.files);
  const handles = items.map(item => item.webkitGetAsEntry?.() || item.getAsFile());
  const files = [];
  for (const handle of handles) {
    if (!handle) continue;
    if (handle.isDirectory || handle.isFile) await collectEntry(handle, '', files);
    else files.push(...selectedFiles([handle]));
  }
  return files;
}

export function uploadPane(panel, tr, send, showError, cancel) {
  const queue = new Map();
  let busy = false;
  let disposed = false;
  panel.innerHTML = `
    <div class="upload-drop">
      <input type="file" multiple hidden>
      <input type="file" multiple webkitdirectory hidden>
      <p>${tr('Drop or paste your files, folder, or images here. ', '将文件、文件夹或图片拖放或粘贴到此处。')}
        <button type="button">${tr('Select files', '选择文件')}</button>${tr(' or ', '或')}<button type="button">${tr('select a folder', '选择文件夹')}</button>${tr(' from your computer.', '。')}</p>
      <ul hidden></ul>
    </div>
    <button type="button" class="upload-submit" disabled>${tr('Upload', '上传')}</button>`;
  const drop = panel.querySelector('.upload-drop');
  const list = drop.querySelector('ul');
  const submit = panel.querySelector('.upload-submit');

  let pending = 0, blocked = false;
  const progressBox = document.createElement('div');
  progressBox.className = 'upload-live';
  progressBox.hidden = true;
  progressBox.innerHTML = `
    <div class="upload-heading"><button type="button">${tr('Cancel','取消')}</button><strong></strong></div>
    <div class="upload-card">
      <div class="upload-art">
        <svg viewBox="0 0 116 152" aria-hidden="true">
          <rect width="116" height="152" rx="6" fill="#595959"/>
          <path d="M55 72C42 43 59 39 58 58S36 108 31 101C23 89 89 76 86 91Q83 102 55 72Z" fill="none" stroke="#4c1c18" stroke-width="4"/>
        </svg>
        <button type="button" aria-label="${tr('Cancel upload','取消上传')}"></button>
      </div>
      <div class="upload-name"></div><small></small>
    </div>
    <div class="upload-meter" role="progressbar" aria-label="${tr('Uploading','正在上传')}"></div>
    <div class="upload-status"><span></span><div><div></div><small></small></div>
      <button type="button" aria-label="${tr('Cancel upload','取消上传')}">×</button>
    </div>`;
  drop.after(progressBox);
  progressBox.querySelectorAll('button').forEach(button => button.onclick = cancel);
  const find = selector => progressBox.querySelector(selector);
  const format = bytes => bytes < 1024 ? bytes+' B' : bytes < 1048576 ?
    Math.round(bytes/1024)+' KB' : (bytes/1048576).toFixed(1)+' MB';

  function start() {
    if (busy || disposed || panel.hidden || pending || !queue.size) return;
    const count = queue.size;
    const total = Array.from(queue.values()).reduce((n,file)=>n+file.size,0);
    const started = performance.now();
    let done = 0, active;
    find('strong').textContent = tr('Uploading '+count+(count===1?' file':' files'),'正在上传 '+count+' 个文件');
    function display(path,file,loaded) {
      if (disposed) return;
      if (active !== path) {
        active = path;
        const name = find('.upload-name');
        name.title = path;
        const chars = Array.from(path);
        name.textContent = chars.length>28 ? chars.slice(0,14).join('')+'…'+chars.slice(-11).join('') : path;
        find('.upload-card small').textContent = format(file.size);
        find('.upload-art').dataset.kind = file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1].toUpperCase() || '';
        find('.upload-art').classList.toggle('pdf',/\.pdf$/i.test(path));
      }
      const bytes = done + Math.min(file.size,loaded);
      const percent = total ? Math.floor(100*bytes/total) : queue.size ? 0 : 100;
      const seconds = bytes ? Math.ceil((performance.now()-started)*(total-bytes)/bytes/1000) : null;
      const bar = find('.upload-meter');
      bar.style.setProperty('--uploaded',percent+'%');
      bar.setAttribute('aria-valuenow',percent);
      find('.upload-status div div').textContent = tr('Uploading: ','正在上传：')+percent+'%';
      find('.upload-status small').textContent = format(bytes)+tr(' of ',' / ')+format(total)+
        (seconds===null?'':tr(' · '+seconds+'s left',' · 剩余 '+seconds+' 秒'));
    }
    const entries = Array.from(queue, ([path,file]) => ({
      path,file,progress:loaded=>display(path,file,loaded),
      uploaded:()=>{
        queue.delete(path);
        display(path,file,file.size);
        done += file.size;
      }
    }));
    entries[0].progress(0);
    run(() => send(entries));
  }

  function render() {
    list.replaceChildren();
    list.hidden = !queue.size;
    for (const path of queue.keys()) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = path;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', tr('Remove ', '移除 ') + path);
      remove.onclick = () => {
        queue.delete(path);
        showError('');
        render();
      };
      row.append(name, remove);
      list.append(row);
    }
    submit.disabled = busy || pending > 0 || !queue.size;
  }

  async function run(action) {
    if (busy || disposed) return;
    busy = true;
    drop.hidden = true;
    progressBox.hidden = false;
    submit.disabled = true;
    try {
      await action();
    } catch (error) {
      if (!disposed) showError(error.message || String(error));
    } finally {
      busy = false;
      if (!disposed) {
        drop.hidden = false;
        progressBox.hidden = true;
        render();
      }
    }
  }

  function add(files) {
    if (disposed) return;
    let added = false;
    for (const {path, file} of files) {
      if (path.includes('/') && path.split('/').some(part => part.startsWith('.'))) continue;
      if (queue.has(path)) {
        blocked = true;
        showError(tr('Already queued. Remove the first file to replace it: ', '该文件已在列表中，如需替换请先移除：') + path);
        continue;
      }
      queue.set(path, file);
      added = true;
    }
    if (!added) blocked = true;
  }

  function ready() {
    if (disposed || pending) return;
    render();
    if (!blocked) start();
    blocked = false;
  }

  const inputs = drop.querySelectorAll('input');
  drop.querySelectorAll('p button').forEach((button, i) => {
    const input = inputs[i];
    button.onclick = () => input.click();
    input.onchange = () => {
      if (!busy) {
        if (queue.size) blocked = true;
        add(selectedFiles(input.files));
        ready();
      }
      input.value = '';
    };
  });

  function receive(event) {
    if (disposed || panel.hidden || !panel.isConnected) return;
    const data = event.clipboardData || event.dataTransfer;
    if (!data || (!data.files.length && !Array.from(data.items || []).some(item => item.kind === 'file'))) return;
    event.preventDefault();
    if (busy) return;
    if (!pending && queue.size) blocked = true;
    pending++;
    submit.disabled = true;
    transferredFiles(data).then(add).catch(e => {
      blocked = true;
      if (!disposed) showError(e.message);
    }).finally(() => {
      pending--;
      ready();
    });
  }

  drop.ondragover = event => {
    event.preventDefault();
    if (!busy) drop.classList.add('dragging');
  };
  drop.ondragleave = event => {
    if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging');
  };
  drop.ondrop = event => {
    event.preventDefault();
    drop.classList.remove('dragging');
    receive(event);
  };
  document.addEventListener('paste', receive);
  submit.onclick = start;
  return () => {
    disposed = true;
    document.removeEventListener('paste', receive);
  };
}
