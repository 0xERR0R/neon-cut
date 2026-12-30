import test from 'node:test'
import assert from 'node:assert/strict'
import { keyAction } from '../js/input.js'
import { createGame, command, tick } from '../js/game.js'

test('Pause ignores key repeats and skips time spent paused', () => {
  assert.equal(keyAction('P',true),null)
  assert.equal(keyAction('ArrowDown',false),'down')
  const g = createGame()
  command(g,'down')
  tick(g,25)
  command(g,keyAction('p',false))
  command(g,'hide')
  tick(g,5000)
  assert.equal(g.timeMs,25)
  command(g,'pause')
  tick(g,25)
  assert.equal(g.player.y,6)
})
