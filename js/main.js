import { createGame, sync, command } from './game.js'
import { bindInput } from './input.js'
import { bindDebug } from './debug.js'
import { progress } from './field.js'
import { render } from './renderer.js'

const game = createGame()
const canvas = document.querySelector('canvas')
const percent = document.querySelector('#percent')
const fill = document.querySelector('#fill')
let previousPercent = -1
const panel = document.querySelector('#panel')
const updateDebug = bindDebug(game)
let frames = 0, sampledAt = performance.now(), fps = 0, started = false

function send(action) {
  if (action === 'debug') {
    panel.hidden = !panel.hidden
    document.querySelector('#debug').setAttribute('aria-expanded', String(!panel.hidden))
  } else if (action === 'faster' || action === 'slower') {
    sync(game, performance.now())
    const step = action === 'faster' ? 5 : -5
    game.settings.speed = Math.min(80, Math.max(20, game.settings.speed + step))
  } else {
    command(game,action,performance.now())
    if (action === 'restart') started = false
    if (game.player.moving) started = true
    document.querySelector('#message').hidden = started && !game.paused
    document.querySelector('#headline').textContent = game.paused ? 'Pause' : 'Bereit?'
    document.querySelector('#hint').textContent = game.paused ? 'P zum Fortsetzen' : 'Pfeiltaste zum Starten'
    document.querySelector('#pause span').textContent = game.paused ? 'Weiter' : 'Pause'
  }
  updateDebug(fps)
}
bindInput(send)
updateDebug(fps)
render(canvas,game)

function frame(now) {
  sync(game, performance.now())
  frames++
  if (now - sampledAt >= 500) {
    fps = Math.round(frames * 1000 / (now - sampledAt))
    sampledAt = now
    frames = 0
    updateDebug(fps)
  }
  render(canvas,game)
  const value = progress(game.field)
  if (value !== previousPercent) {
    percent.textContent = value.toFixed(1).replace('.',',') + ' %'
    fill.style.width = `${value}%`
    previousPercent = value
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
