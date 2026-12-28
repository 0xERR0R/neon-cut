import { SPEED } from './config.js'

export function bindDebug({settings}) {
  const speed = document.querySelector('#speed')
  const rate = document.querySelector('#rate')
  const fpsLabel = document.querySelector('#fps')
  const collision = document.querySelector('#collision')
  const grid = document.querySelector('#grid')
  const changed = document.querySelector('#changed')
  speed.oninput = () => { settings.speed = speed.valueAsNumber }
  speed.onpointerup = () => speed.blur()
  collision.onchange = () => { settings.selfCollision = collision.checked }
  grid.onchange = () => { settings.grid = grid.checked }
  return fps => {
    if (speed.valueAsNumber !== settings.speed) speed.value = settings.speed
    rate.value = `${settings.speed} Zellen/s`
    fpsLabel.value = `${fps} FPS`
    grid.checked = settings.grid
    collision.checked = settings.selfCollision
    changed.hidden = settings.speed === SPEED && settings.selfCollision
  }
}
