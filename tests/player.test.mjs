import test from 'node:test'
import assert from 'node:assert/strict'
import { createPlayer, turn, advance, position } from '../js/player.js'

test('Pip turns at cell centers, stops at the border and can reverse there', () => {
  const p = createPlayer(), ok = () => true
  turn(p,'down',false)
  advance(p,.5,ok)
  turn(p,'left',false)
  assert.deepEqual(position(p), [120,4.5])
  advance(p,1,ok)
  assert.deepEqual(position(p), [119.5,5])
  advance(p,300,ok)
  assert.deepEqual(position(p), [4,5])
  turn(p,'right',false)
  advance(p,1,ok)
  assert.deepEqual(position(p), [5,5])
})

test('Pip stays fully visible when turning in all four corners', () => {
  const p = createPlayer()
  for (const [dir,x,y] of [['right',235,4], ['up',235,4], ['down',235,115], ['left',4,115], ['up',4,4]]) {
    turn(p,dir,false)
    advance(p,300,()=>true)
    assert.deepEqual(position(p), [x,y])
    assert.equal(p.moving,false)
  }
})
