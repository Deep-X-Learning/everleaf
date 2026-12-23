self.onmessage = async ({data}) => {
  try {
    const url = new URL(data)
    if (url.protocol !== 'https:' || url.username || url.password) throw Error()
    const response = await fetch(url, {
      credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', mode:'cors'
    })
    if (response.status !== 200 || response.headers.has('content-range')) throw Error()
    const reader = response.body.getReader()
    const parts = []
    let size = 0
    while (true) {
      const {done, value} = await reader.read()
      if (done) break
      size += value.length
      if (size > 25*1024*1024) return postMessage('size')
      parts.push(value)
    }
    postMessage(new Blob(parts))
  } catch { postMessage('error') }
}
