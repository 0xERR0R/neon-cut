const actions = new Map(Object.entries({
  arrowup:'up', arrowleft:'left', arrowdown:'down', arrowright:'right',
  p:'pause', r:'restart', d:'debug', '+':'faster', '-':'slower'
}))

export function keyAction(key, repeat) {
  return repeat ? null : actions.get(key.toLowerCase()) ?? null
}

export function bindInput(send) {
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return
    if (event.target.tagName === 'SELECT' && event.key.toLowerCase() !== 'd') return
    if (event.target.type === 'number' && event.key.toLowerCase() !== 'd') return
    if (event.target.type === 'range' && event.key.startsWith('Arrow')) return
    if (!keyAction(event.key,false)) return
    event.preventDefault()
    const action = keyAction(event.key,event.repeat)
    if (action) send(action)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) send('hide')
  })
  for (const id of ['pause','restart','debug']) {
    document.getElementById(id).onclick = () => send(id)
  }
}
