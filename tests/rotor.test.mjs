import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, command, tick, startLevel } from '../js/game.js'
import { REVEALED, TRAIL, progress } from '../js/field.js'
import { flight } from '../js/enemies.js'

test('Direct level selection introduces one rotor at level 3 and two from level 6 onward', () => {
  const game = createGame()
  assert.equal(game.rotors.length,0)
  command(game,'down')
  tick(game,200)
  game.settings.grid = true
  startLevel(game,2)
  assert.equal(game.rotors.length,0)
  assert.equal(game.trail.length,0)
  for (const [level,count] of [[3,1],[5,1],[6,2],[8,2]]) {
    startLevel(game,level)
    assert.equal(game.level,level)
    assert.equal(game.lives,3)
    assert.ok(game.settings.grid)
    assert.equal(progress(game.field),0)
    assert.equal(game.rotors.length,count)
    const start = structuredClone(game.rotors)
    if (count===2) assert.notEqual(start[0].y,start[1].y)
    tick(game,1000)
    assert.deepEqual(game.rotors,start)
    command(game,'left')
    tick(game,200)
    game.rotors.forEach((rotor,i) => {
      assert.notEqual(rotor.x,start[i].x)
      assert.equal(game.field.cells[Math.round(rotor.y)*240+Math.round(rotor.x)],REVEALED)
    })
  }
  command(game,'restart')
  assert.equal(game.rotors.length,0)
})

test('Rotor bounces off the outer edge, hidden territory and trails, but enters captured tiles', () => {
  const game = createGame()
  startLevel(game,3)
  const rotor = {...game.rotors[0],x:40,y:4,sx:1,sy:1}
  const fly = (enemy=rotor) => flight(game.field,enemy,10*Math.SQRT2,400).end
  assert.equal(fly().sy,-1)
  assert.equal(fly({...rotor,sy:-1}).sy,1)
  for (let y=8;y<20;y++) game.field.cells.fill(TRAIL,y*240+30,y*240+50)
  assert.equal(fly().sy,-1)
  for (let y=8;y<20;y++) game.field.cells.fill(REVEALED,y*240+30,y*240+50)
  assert.equal(fly().y,8)
})

test('Rotor contact on the border costs one life and allows a safe restart', () => {
  const game = createGame()
  startLevel(game,3)
  game.settings.frozen = true
  Object.assign(game.rotors[0],{x:130,y:4})
  command(game,'right')
  tick(game,250)
  assert.equal(game.lives,2)
  tick(game,400)
  assert.equal(game.started,false)
  assert.equal(game.field.cells[game.player.y*240+game.player.x],REVEALED)
  command(game,'left')
  tick(game,100)
  assert.equal(game.lives,2)
})

test('The second rotor can hit Pip first and simultaneous hits cost only one life', () => {
  for (const firstX of [150,130]) {
    const game = createGame()
    startLevel(game,6)
    game.settings.frozen = true
    Object.assign(game.rotors[0],{x:firstX,y:4})
    Object.assign(game.rotors[1],{x:130,y:4})
    command(game,'right')
    tick(game,250)
    assert.equal(game.lives,2)
    tick(game,400)
    assert.notDeepEqual(game.rotors[0],game.rotors[1])
    command(game,'left')
    tick(game,100)
    assert.equal(game.lives,2)
  }
})
