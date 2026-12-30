import test from 'node:test'
import assert from 'node:assert/strict'
import { mosaic, scale } from '../js/effects.js'

test('Separate cuts in the same tile animate independently', () => {
  const [a] = mosaic([2000,2001],0,()=>0)
  const [b] = mosaic([2002],200,()=>0)
  assert.deepEqual(a.ids,[2000,2001])
  assert.deepEqual(b.ids,[2002])
  assert.equal(scale(a,50),.5)
  assert.equal(scale(b,50),0)
  assert.equal(scale(b,600),1)
  assert.equal(mosaic([2003,2004],0,()=>0).length,2)
})
