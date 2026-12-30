import test from 'node:test'
import assert from 'node:assert/strict'
import { levelRules } from '../js/levels.js'
import { spawnMines, flight } from '../js/enemies.js'
import { createField, TRAIL, REVEALED } from '../js/field.js'
import { fits } from '../js/collision.js'
import { createPlayer } from '../js/player.js'

test('A mine grazes the outside corner of an L-shaped wall without entering it', () => {
  const field = createField()
  for (let d=0; d<8; d++) {
    field.cells[20*240+20-d] = REVEALED
    field.cells[(20+d)*240+20] = REVEALED
  }
  const {end} = flight(field,{x:20.6,y:18,sx:1,sy:1},20*Math.SQRT2,25)
  assert.ok(fits(field,end.x,end.y))
  assert.deepEqual([end.sx,end.sy],[1,-1])
})

test('Mines use the remaining time after bouncing off walls and inside corners', () => {
  const f = createField()
  for (const [sx,sy,ms,x,y] of [[-1,-1,300,10.8,10.8],[-1,1,200,9.8,12],[1,-1,200,12,9.8]]) {
    const {end} = flight(f,{x:10,y:10,sx,sy},10*Math.SQRT2,ms)
    assert.deepEqual([end.sx,end.sy],[1,1])
    assert.ok(Math.abs(end.x-x)<1e-6 && Math.abs(end.y-y)<1e-6)
  }
  f.cells[11*240+11] = TRAIL
  const {end} = flight(f,{x:10,y:10,sx:1,sy:1},10*Math.SQRT2,200)
  assert.ok(Math.abs(end.x-12)<1e-6 && Math.abs(end.y-12)<1e-6)
})

test('Level 7 keeps the difficulty of level 6', () => {
  assert.deepEqual([1,2,3,4,5,6,7].map(n => {
    const {count,speed} = levelRules(n)
    return [count,speed]
  }), [[2,24],[3,24],[3,30],[4,30],[4,36],[5,36],[5,36]])
  assert.equal(levelRules(1,60).speed,36)
})

test('Mines spawn safely even when the random generator repeats a value', () => {
  const mines = spawnMines(5,createPlayer(),()=>0)
  assert.equal(mines.length,5)
  for (const [i,m] of mines.entries()) {
    assert.ok(m.x>=9.5 && m.x<=229.5 && m.y>=9.5 && m.y<=109.5)
    assert.ok(Math.hypot(m.x-120,m.y-4)>=24)
    for (const n of mines.slice(0,i)) assert.ok(Math.hypot(m.x-n.x,m.y-n.y)>=16)
  }
})
