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

export function uploadPane(panel, tr, send, showError) {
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

  let pending = 0;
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
    panel.querySelectorAll('button').forEach(button => button.disabled = true);
    try {
      await action();
    } catch (error) {
      if (!disposed) showError(error.message || String(error));
    } finally {
      busy = false;
      if (!disposed) {
        panel.querySelectorAll('button').forEach(button => button.disabled = false);
        render();
      }
    }
  }

  function add(files) {
    for (const {path, file} of files) {
      if (path.includes('/') && path.split('/').some(part => part.startsWith('.'))) continue;
      if (queue.has(path)) {
        showError(tr('Already queued. Remove the first file to replace it: ', '该文件已在列表中，如需替换请先移除：') + path);
        continue;
      }
      queue.set(path, file);
    }
  }

  const inputs = drop.querySelectorAll('input');
  drop.querySelectorAll('p button').forEach((button, i) => {
    const input = inputs[i];
    button.onclick = () => input.click();
    input.onchange = () => {
      if (!busy) {
        add(selectedFiles(input.files));
        render();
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
    pending++;
    submit.disabled = true;
    transferredFiles(data).then(add).catch(e => {
      if (!disposed) showError(e.message);
    }).finally(() => {
      pending--;
      if (!disposed) render();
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
  submit.onclick = () => run(() => send(Array.from(queue, ([path, file]) => ({path, file, uploaded: () => queue.delete(path)}))));
  return () => {
    disposed = true;
    document.removeEventListener('paste', receive);
  };
}
