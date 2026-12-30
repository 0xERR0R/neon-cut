import test from 'node:test'
import assert from 'node:assert/strict'
import { createField, progress, groups, resolveParts } from '../js/field.js'
import { assignMines } from '../js/enemies.js'

test('A region of 255 cells eliminates all mines, while 256 cells protect even a single mine',()=>{
  const a=Array.from({length:255},(_,i)=>i), b=Array.from({length:256},(_,i)=>300+i)
  const m={}, n={}, p={}
  assert.deepEqual(resolveParts([a,b],[[m,n],[p]]),{ids:a,eliminated:[m,n]})
  assert.deepEqual(resolveParts([a,b],[[m],[]],1),{ids:b,eliminated:[]})
  assert.deepEqual(resolveParts([a,b],[[m],[n]],1),{ids:[],eliminated:[]})
})

test('Mines on the trail belong to the last side visited; unrelated mines are ignored',()=>{
  const m={x:120,y:20,lastHidden:4919}
  assert.deepEqual(assignMines([[4919],[4921]],[m,{x:200,y:60}],[4920]),[[m],[]])
})

test('The border does not count toward progress', () => {
  const f = createField()
  assert.equal(progress(f), 0)
  assert.equal(f.cells[7*240+8], 1)
  assert.equal(f.cells[8*240+8], 0)
  f.cells.fill(1)
  assert.equal(progress(f), 100)
})

test('Only edge neighbors connect and only affected regions count', () => {
  const f = createField()
  f.cells.fill(1)
  for (const i of [2000,2001,2242,3000]) f.cells[i] = 0
  assert.deepEqual(groups(f,2000).sort(), [2000,2001])
  assert.equal(f.cells[3000], 0)
})
