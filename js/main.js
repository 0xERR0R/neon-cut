import { createGame, sync, command } from './game.js'
import { bindInput } from './input.js'
import { bindDebug } from './debug.js'
import { progress } from './field.js'
import { render } from './renderer.js'
import { LEVEL_GOAL, WIDTH, HEIGHT } from './config.js'

const game = createGame()
const canvas = document.querySelector('canvas')
const percent = document.querySelector('#percent')
const fill = document.querySelector('#fill')
let previousPercent = -1
const panel = document.querySelector('#panel')
const updateDebug = bindDebug(game)
let frames = 0, sampledAt = performance.now(), fps = 0
document.querySelector('#goal').textContent = `${LEVEL_GOAL}%`
let previousState, previousLevel, previousLives

function updateMessage() {
  const complete = game.completedAt !== null && !game.captures.length
  if (previousLives !== game.lives) {
    const lives = document.querySelector('#lives')
    lives.setAttribute('aria-label',`${game.lives} ${game.lives === 1 ? 'life' : 'lives'}`)
    lives.replaceChildren(...Array.from({length:game.lives},()=>{
      const icon = new Image()
      icon.src = './pip.svg'
      icon.alt = ''
      return icon
    }))
    previousLives = game.lives
  }
  const state = game.gameOver ? 'over' : game.paused ? 'paused' : complete ? 'complete' : game.started ? 'playing' : 'ready'
  if (state === previousState && game.level === previousLevel) return
  previousState = state
  previousLevel = game.level
  document.querySelector('#level').textContent = String(game.level).padStart(2,'0')
  document.querySelector('#message').hidden = state === 'playing'
  const markers = document.querySelector('#rotorMarkers')
  markers.replaceChildren()
  if (state === 'ready') {
    for (const rotor of game.rotors) {
      const marker = document.createElement('div')
      marker.className = 'rotorMarker'
      marker.textContent = 'Rotor'
      marker.style.left = `${100*(rotor.x+.5)/WIDTH}%`
      marker.style.top = `${100*(rotor.y+.5)/HEIGHT}%`
      marker.classList.toggle('below',rotor.y < HEIGHT/2)
      markers.append(marker)
    }
  }
  document.querySelector('#pause span').textContent = game.paused ? 'Resume' : 'Pause'
  const headline = document.querySelector('#headline')
  const hint = document.querySelector('#hint')
  if (game.gameOver) {
    headline.textContent = 'Game Over'
    hint.textContent = `Level ${game.level} · Press R to restart`
  } else if (game.paused) {
    headline.textContent = 'Paused'
    hint.textContent = 'Press P to resume'
  } else if (complete) {
    headline.textContent = `Level ${game.level} complete!`
    hint.textContent = `Up next: Level ${game.level + 1}`
  } else {
    headline.textContent = 'Ready?'
    hint.textContent = 'Press an arrow key to start'
  }
}

function send(action) {
  if (action === 'debug') {
    panel.hidden = !panel.hidden
    document.querySelector('#debug').setAttribute('aria-expanded', String(!panel.hidden))
    if (!panel.hidden) {
      const target = document.querySelector('#targetLevel')
      target.value = game.level
      target.select()
    }
  } else if (action === 'faster' || action === 'slower') {
    sync(game, performance.now())
    const step = action === 'faster' ? 5 : -5
    game.settings.speed = Math.min(80, Math.max(20, game.settings.speed + step))
  } else {
    command(game,action,performance.now())
  }
  updateDebug(fps)
}
bindInput(send)
updateDebug(fps)
updateMessage()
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
  updateMessage()
  const value = progress(game.field)
  if (value !== previousPercent) {
    const displayed = Math.floor(value * 10) / 10
    percent.textContent = displayed.toFixed(1) + '%'
    fill.style.width = `${Math.min(100, value * 100 / LEVEL_GOAL)}%`
    previousPercent = value
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
