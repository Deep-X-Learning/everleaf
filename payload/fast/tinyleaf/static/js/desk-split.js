// Keep the divider reachable even when its pane is collapsed.
export function divider(handle, pane, resize, changed = () => {}) {
  const right = handle.id === 'resize-pdf'
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.title = ''
  toggle.append(document.createElement('span'))
  toggle.className = 'pane-toggle'
  toggle.setAttribute('aria-controls', pane.id)
  handle.append(toggle)
  function update() {
    handle.title = document.documentElement.lang.startsWith('zh') ? '调整大小' : 'Resize'
    const closed = pane.classList.contains('collapsed')
    handle.classList.toggle('folded', closed)
    toggle.setAttribute('aria-expanded', String(!closed))
    const label = document.documentElement.lang.startsWith('zh')
      ? (closed ? '展开' : '收起') + (right ? ' PDF 预览' : '侧栏')
      : (closed ? 'Click to show the ' : 'Click to hide the ') + (right ? 'PDF' : 'panel')
    toggle.ariaLabel = label
  }
  const observer = new MutationObserver(update)
  observer.observe(pane, {attributes:true, attributeFilter:['class']})
  observer.observe(document.documentElement, {attributes:true, attributeFilter:['lang']})
  update()
  function fold() {
    changed(pane.classList.toggle('collapsed'))
    update()
  }
  toggle.onclick = fold
  handle.ondblclick = e => { if (e.target === handle) fold() }
  function size(width) {
    const closed = pane.classList.contains('collapsed')
    if (width <= 0) {
      if (!closed) fold()
      return
    }
    if (closed) fold()
    // Leave both dividers reachable, even with a nested editor workspace.
    const adjacent = right ? handle.previousElementSibling : handle.nextElementSibling
    let available = pane.offsetWidth + adjacent.offsetWidth
    if (!right) {
      if (adjacent.id === 'workspace') available -= adjacent.querySelector('#resize-pdf').offsetWidth
      else available += document.getElementById('pdf').offsetWidth
    }
    if (available > 0) resize(Math.min(available, Math.ceil(width)))
  }
  toggle.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    size(pane.offsetWidth + (right === (e.key === 'ArrowLeft') ? 16 : -16))
  }
  dragPane(handle, pane, right, size)
}

export function dragPane(handle, pane, right, resize) {
  handle.onpointerdown = e => {
    if (!e.isPrimary || e.button || e.target !== handle) return
    e.preventDefault()
    const start = e.clientX, width = pane.offsetWidth
    handle.setPointerCapture(e.pointerId)
    handle.classList.add('active')
    handle.onpointermove = event => {
      if (event.pointerId === e.pointerId)
        resize(width + (event.clientX - start) * (right ? -1 : 1))
    }
    handle.onlostpointercapture = () => {
      handle.classList.remove('active')
      handle.onpointermove = null
    }
  }
}
