import test from 'node:test'
import assert from 'node:assert/strict'
import { createField, progress, groups, claim } from '../js/field.js'

test('Rand zählt nicht zum Fortschritt', () => {
  const f = createField()
  assert.equal(progress(f), 0)
  assert.equal(f.cells[7*240+8], 1)
  assert.equal(f.cells[8*240+8], 0)
  f.cells.fill(1)
  assert.equal(progress(f), 100)
})

test('Nur Kanten verbinden; nur betroffene Teile zählen', () => {
  const f = createField()
  f.cells.fill(1)
  for (const i of [2000,2001,2242,3000]) f.cells[i] = 0
  assert.deepEqual(groups(f,2000).sort(), [2000,2001])
  assert.deepEqual(claim([[2242],[2000,2001]]), [2242])
  assert.equal(f.cells[3000], 0)
  assert.deepEqual(claim([[2242],[2000]]), [2242])
  assert.deepEqual(claim([[2000,2001]]), [])
})
