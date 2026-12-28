import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, command, tick } from '../js/game.js'
import { progress } from '../js/field.js'
import { position } from '../js/player.js'

function move(g, dir, ms) {
  command(g, dir)
  tick(g, ms)
}

test('Eingaben zwischen Frames gelten erst ab ihrem Zeitstempel', () => {
  const g = createGame()
  command(g,'down',0)
  command(g,'right',110)
  tick(g,40)
  assert.deepEqual(position(g.player),[121,9])
})

test('Bei deaktivierter Kollision folgt die Spur auch beim Kreuzen dem Weg', () => {
  const g = createGame()
  g.settings.selfCollision = false
  for (const [dir,ms] of [['down',600],['right',250],['up',250],['left',250],['up',150],['left',250]]) move(g,dir,ms)
  for (let i=1; i<g.trail.length; i++) {
    assert.ok([1,240].includes(Math.abs(g.trail[i]-g.trail[i-1])))
  }
  move(g,'up',150)
  const ids = g.captures[0].ids
  assert.equal(new Set(ids).size,ids.length)
})

test('Gerader Schnitt unabhängig vom Bildtakt', () => {
  for (const dt of [1,20,100,2700]) {
    const g = createGame()
    command(g, 'down')
    for (let t=0; t<2700; t+=dt) tick(g,dt)
    assert.deepEqual(position(g.player), [120,112])
    assert.equal(progress(g.field), 50)
    assert.equal(g.trail.length, 0)
    assert.equal(g.captures[0].ids.length, 11648)
    tick(g,400)
    assert.equal(g.captures.length, 0)
    assert.deepEqual(position(g.player), [120,115])
  }
})

test('Umkehr und Selbstkontakt im langen Frame', () => {
  for (const enabled of [true,false]) {
    const g = createGame()
    g.settings.selfCollision = enabled
    move(g,'down',200)
    move(g,'up',25)
    assert.equal(g.player.y,13)
    move(g,'right',75)
    move(g,'up',50)
    move(g,'left',150)
    assert.deepEqual(position(g.player), enabled ? [120,7] : [117,11])
    assert.equal(g.trail.length===0,enabled)
    assert.equal(progress(g.field),0)
  }
})

test('Winkelschnitt ohne Teilung und Neustart', () => {
  const g = createGame()
  move(g,'down',100)
  move(g,'right',100)
  move(g,'up',25)
  assert.equal(g.captures[0].ids.length,5)
  g.settings.grid = true
  move(g,'down',100)
  command(g,'restart')
  assert.equal(g.settings.grid,true)
  assert.equal(g.captures.length,0)
  assert.deepEqual(position(g.player),[120,4])
  assert.equal(progress(g.field),0)
})
