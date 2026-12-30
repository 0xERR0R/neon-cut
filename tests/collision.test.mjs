import test from 'node:test'
import assert from 'node:assert/strict'
import { circleHit, trailHit } from '../js/collision.js'

test('Kontakt zwischen zwei Bildern', () => {
  assert.ok(Math.abs(circleHit([0,0],[10,0],[5,0],[5,0],2.8)-.22)<1e-8)
  assert.ok(Math.abs(trailHit([0,0],[10,0],[5,-2],[5,2],1.9)-.31)<1e-8)
  assert.equal(trailHit([0,4],[10,4],[5,-2],[5,2],1.9),Infinity)
  assert.equal(circleHit([0,0],[1,0],[2,0],[3,0],2.8),0)
})

test('Die Spur kann erst nach dem Zeichnen getroffen werden', () => {
  assert.equal(trailHit([8,-5],[8,15],[0,0],[0,0],1.9,[10,0]),Infinity)
  assert.ok(Math.abs(trailHit([5,10],[5,0],[0,0],[0,0],1.9,[10,0])-.81)<1e-8)
})
