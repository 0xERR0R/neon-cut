import { startLevel, sync } from './game.js'
import { levelRules } from './levels.js'
import { bonuses, spawnBonus } from './bonus.js'

export function bindDebug(game) {
  const { settings } = game
  const defaults = {...settings}
  const byId = id => document.getElementById(id)
  const controls = [...document.querySelectorAll('#panel input:not([type=number])')]
  const key = input => input.id === 'collision' ? 'selfCollision' : input.id
  let fps = 0
  const target = byId('targetLevel')
  target.max = Number.MAX_SAFE_INTEGER
  const bonusType = byId('bonusType')
  for (const [type,bonus] of Object.entries(bonuses)) bonusType.add(new Option(bonus.name,type))
  byId('bonusForm').onsubmit = event => {
    event.preventDefault()
    sync(game,performance.now())
    spawnBonus(game,bonusType.value)
    byId('debug').click()
    byId('debug').focus({preventScroll:true})
  }
  byId('jump').onsubmit = event => {
    event.preventDefault()
    startLevel(game,target.valueAsNumber)
    byId('panel').hidden = true
    byId('debug').setAttribute('aria-expanded','false')
    byId('debug').focus({preventScroll:true})
    update()
  }

  function update(currentFps = fps) {
    fps = currentFps
    const level = levelRules(game.level,settings.speed)
    for (const input of controls) {
      const value = settings[key(input)]
      if (input.type === 'checkbox') input.checked = value
      else if (input.valueAsNumber !== (value ?? 0)) input.value = value ?? 0
    }
    byId('rate').value = `${settings.speed} cells/s`
    byId('fps').value = `${fps} FPS`
    byId('intervalValue').value = `${settings.bombInterval} s`
    byId('blastValue').value = `${settings.blastSize} × ${settings.blastSize}`
    byId('mineRate').value = settings.mineSpeed === null ? `Level: ${level.speed} cells/s` : `${settings.mineSpeed} cells/s`
    byId('count').value = settings.mineCount ?? `Level: ${level.count}`
    byId('area').value = `${settings.minTiles} ${settings.minTiles === 1 ? 'tile' : 'tiles'}`
    byId('changed').hidden = controls.every(input => {
      const name = key(input)
      return name === 'grid' || name === 'showHitboxes' || settings[name] === defaults[name]
    })
  }
  for (const input of controls) {
    input.oninput = () => {
      sync(game,performance.now())
      const value = input.type === 'checkbox' ? input.checked : input.valueAsNumber
      const levelDefault = input.id === 'mineCount' || input.id === 'mineSpeed'
      settings[key(input)] = levelDefault && value === 0 ? null : value
      update()
    }
    if (input.type === 'range') input.onpointerup = () => input.blur()
  }
  return update
}
