import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, startLevel, command, tick } from '../js/game.js'
import { HIDDEN, REVEALED, TRAIL, progress } from '../js/field.js'
import { WIDTH, HEIGHT, BORDER, TILE } from '../js/config.js'

function levelFour() {
  const game = createGame()
  startLevel(game,4)
  game.rotors = []
  game.mines = [{x:40,y:40,sx:1,sy:1}]
  game.settings.mineSpeed = 0
  return game
}

test('Rivet starts at level 4, waits for input and patrols without damaging the border', () => {
  const game = createGame()
  startLevel(game,3)
  assert.equal(game.rivet,null)
  for (const level of [4,6,9]) {
    startLevel(game,level)
    const start = {...game.rivet}
    tick(game,500)
    assert.deepEqual(game.rivet,start)
    command(game,'left')
    tick(game,1000)
    assert.notEqual(game.rivet.x,start.x)
    assert.equal(progress(game.field),0)
    const moving = structuredClone(game.rivet)
    game.settings.frozen = true
    tick(game,500)
    assert.deepEqual(game.rivet,moving)
    game.settings.frozen = false
  }
  command(game,'restart')
  assert.equal(game.rivet,null)
})

test('Rivet undoes a real capture one tile at a time, independently of frame rate', () => {
  for (const dt of [25,1000]) {
    const g = levelFour()
    g.settings.rivetCollision = false
    command(g,'down')
    tick(g,2700)
    assert.equal(progress(g.field),50)
    command(g,'left')
    for (let t=0;t<5000;t+=dt) tick(g,dt)
    assert.ok(progress(g.field)<50)
    for (let y=0;y<HEIGHT;y++) for (let x=0;x<WIDTH;x++) {
      if (x<BORDER || x>=WIDTH-BORDER || y<BORDER || y>=HEIGHT-BORDER) {
        assert.equal(g.field.cells[y*WIDTH+x],REVEALED)
      }
    }
  }
})

test('Rivet reopens a narrow divider without touching the original border', () => {
  const g = levelFour()
  const x = Math.round(g.rivet.x)
  for (let y=BORDER;y<HEIGHT-BORDER;y++) g.field.cells[y*WIDTH+x]=REVEALED
  command(g,'right')
  tick(g,900)
  assert.equal(g.field.cells[(HEIGHT-BORDER-1)*WIDTH+x],HIDDEN)
  assert.equal(g.field.cells[(HEIGHT-BORDER-1-TILE)*WIDTH+x],REVEALED)
  assert.equal(g.field.cells[(HEIGHT-BORDER)*WIDTH+x],REVEALED)
})

test('An open cut and its last safe cell survive repairs', () => {
  const g = levelFour()
  const x = Math.round(g.rivet.x)
  const y = HEIGHT-BORDER-1
  g.field.cells[y*WIDTH+x] = REVEALED
  Object.assign(g.player,{x,y})
  g.settings.rivetCollision = false
  command(g,'up')
  tick(g,900)
  assert.equal(g.field.cells[g.safe],REVEALED)
  assert.ok(g.trail.length>0)
  for (const id of g.trail) assert.equal(g.field.cells[id],TRAIL)
})

test('A cut captures a mine-free pocket reopened after Pip started drawing', () => {
  const game = levelFour()
  for (const [direction,ms] of [['down',2775],['up',1625],['left',25],['down',1550]]) {
    command(game,direction)
    tick(game,ms)
  }
  assert.equal(game.lives,3)
  assert.equal(game.trail.length,0)
  assert.equal(game.field.cells[108*WIDTH+120],REVEALED)
})

test('Contact with Rivet costs one life and Pip can safely move again', () => {
  const g = levelFour()
  g.settings.frozen = true
  Object.assign(g.player,{x:Math.round(g.rivet.x)-10,y:Math.round(g.rivet.y)})
  command(g,'right')
  tick(g,300)
  assert.equal(g.lives,2)
  tick(g,400)
  command(g,'left')
  tick(g,200)
  assert.equal(g.lives,2)
  assert.equal(g.hitAt,null)
})
