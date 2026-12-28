import test from 'node:test'
import assert from 'node:assert/strict'
import { keyAction } from '../js/input.js'
import { createGame, command, tick } from '../js/game.js'

test('Pause ohne Wiederholung und ohne Nachholen', () => {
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
