import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, startLevel, command, tick } from '../js/game.js'
import { HIDDEN, REVEALED, TRAIL, progress } from '../js/field.js'
import { WIDTH } from '../js/config.js'

function levelSeven() {
  const g = createGame()
  startLevel(g,7)
  g.rotors = []
  g.rivet = null
  g.mines = []
  command(g,'left')
  return g
}

function fill(g,x,y,w,h) {
  for (let j=y;j<y+h;j++) g.field.cells.fill(REVEALED,j*WIDTH+x,j*WIDTH+x+w)
}

test('Fuse appears at level 7 and patrols until there is enough captured ground',()=>{
  const g = createGame()
  startLevel(g,6)
  assert.equal(g.fuse,null)
  startLevel(g,7)
  const start = {...g.fuse}
  tick(g,9000)
  assert.deepEqual(g.fuse,start)
  command(g,'left')
  tick(g,9000)
  assert.notEqual(g.fuse.x,start.x)
  assert.equal(g.bomb,null)
  assert.equal(progress(g.field),0)
})

test('Fuse prefers a reachable 25-tile site, drops at 8 s and detonates after 3 s',()=>{
  const g=levelSeven()
  fill(g,160,8,16,16)
  fill(g,100,8,20,20)
  tick(g,7999)
  assert.equal(g.bomb,null)
  tick(g,1)
  assert.equal(g.bomb.x,109.5)
  assert.equal(g.bomb.y,17.5)
  assert.equal(g.bomb.remaining,3000)
  tick(g,2999)
  assert.equal(g.field.cells[8*WIDTH+100],REVEALED)
  tick(g,1)
  assert.equal(g.bomb,null)
  assert.equal(g.field.cells[8*WIDTH+100],HIDDEN)
  assert.equal(g.field.cells[27*WIDTH+119],HIDDEN)
  assert.equal(g.field.repairs,25)
  assert.equal(g.field.cells[Math.round(g.fuse.y)*WIDTH+Math.round(g.fuse.x)],REVEALED)
  tick(g,5000)
  assert.ok(g.bomb)
})

test('Friendly fire hits enemies but preserves the permanent border, Fuse and pickups',()=>{
  const g=levelSeven()
  fill(g,40,8,20,12)
  g.bomb={x:49.5,y:9.5,size:5,remaining:1}
  g.rotors=[{kind:'rotor',x:50,y:4,sx:1,sy:1}]
  g.mines=[{x:42,y:17,sx:1,sy:1},{x:80,y:60,sx:1,sy:1}]
  g.rivet={x:45.5,y:13.5,dx:1,dy:0,action:null}
  g.bonus.item={x:47,y:14,type:'life',born:0}
  tick(g,1)
  assert.equal(g.rotors.length,0)
  assert.equal(g.mines.length,1)
  assert.equal(g.rivet,null)
  assert.ok(g.fuse && g.bonus.item)
  assert.equal(g.field.cells[7*WIDTH+50],REVEALED)
  assert.equal(g.field.cells[8*WIDTH+50],HIDDEN)
})

test('A blast on an open trail costs one life unless Ghost or debug protection is active',()=>{
  for(const mode of ['normal','ghost','debug']) {
    const g=levelSeven()
    command(g,'down')
    tick(g,1200)
    g.bomb={x:121.5,y:21.5,size:5,remaining:25}
    if(mode==='ghost') g.bonus.active={type:'ghost',until:5000}
    if(mode==='debug') g.settings.bombDamage=false
    tick(g,25)
    assert.equal(g.lives,mode==='normal'?2:3)
    assert.equal(g.field.cells[20*WIDTH+120],TRAIL)
  }
})

test('Freeze pauses Fuse and the countdown, then direct blast damage resumes',()=>{
  const g=levelSeven()
  g.bomb={x:5.5,y:5.5,size:5,remaining:100}
  g.bonus.active={type:'freeze',until:5000}
  const x=g.fuse.x
  tick(g,5000)
  assert.equal(g.fuse.x,x)
  assert.equal(g.bomb.remaining,100)
  tick(g,100)
  assert.equal(g.lives,2)
  assert.equal(g.bomb,null)
})

test('Contact with Fuse costs one life and restart clears the bomber and bomb',()=>{
  const g=levelSeven()
  g.settings.frozen=true
  Object.assign(g.fuse,{x:110,y:4})
  tick(g,300)
  assert.equal(g.lives,2)
  command(g,'restart')
  assert.equal(g.fuse,null)
  assert.equal(g.bomb,null)
})

test('A bomb covering the respawn point cannot take a second life immediately',()=>{
  const g=levelSeven()
  Object.assign(g.player,{x:40,y:4})
  Object.assign(g.fuse,{x:37,y:4})
  g.bomb={x:121.5,y:9.5,size:5,remaining:30}
  tick(g,500)
  assert.equal(g.lives,2)
  assert.equal(g.started,false)
  command(g,'left')
  tick(g,100)
  assert.equal(g.lives,2)
})

test('A blast touching only the anchor of an open trail still hits Pip',()=>{
  const g=levelSeven()
  fill(g,112,8,20,20)
  tick(g,6500)
  command(g,'right')
  tick(g,2900)
  command(g,'down')
  tick(g,1600)
  assert.equal(g.field.cells[g.safe],HIDDEN)
  assert.equal(g.lives,2)
})
