import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, command, tick, startLevel } from '../js/game.js'
import { progress } from '../js/field.js'
import { position } from '../js/player.js'

function move(g, dir, ms) {
  command(g, dir)
  tick(g, ms)
}

function fixedMines(g, ...xs) {
  g.settings.frozen = true
  g.mines = xs.map(x=>({x,y:40,sx:1,sy:1}))
}

test('A hit away from spawn returns Pip to a clear top center and keeps mines in their region',()=>{
  const g=createGame()
  startLevel(g,6)
  g.settings.frozen=true
  Object.assign(g.player,{x:40,y:4})
  Object.assign(g.rotors[0],{x:50,y:4})
  Object.assign(g.rotors[1],{x:120,y:4})
  Object.assign(g.rivet,{x:121,y:4})
  g.mines=[{x:120,y:10,sx:1,sy:1},{x:60,y:70,sx:1,sy:1}]
  for (let x=8;x<232;x++) g.field.cells[18*240+x]=1
  const before=progress(g.field)
  move(g,'right',700)
  assert.equal(g.lives,2)
  assert.deepEqual(position(g.player),[120,4])
  assert.equal(g.player.facing,'down')
  assert.equal(g.started,false)
  assert.equal(progress(g.field),before)
  for (const e of [...g.rotors,g.rivet,...g.mines]) assert.ok(Math.hypot(e.x-120,e.y-4)>=8)
  assert.ok(g.mines[0].y<18)
  assert.deepEqual([g.mines[1].x,g.mines[1].y],[60,70])
})

test('A mine on a closing trail uses the last cell it crossed regardless of frame rate',()=>{
  for (const ms of [25,1]) {
    const g=createGame()
    Object.assign(g.settings,{playerCollision:false,trailCollision:false,mineSpeed:48*Math.SQRT2})
    g.mines=[]
    move(g,'down',900)
    move(g,'right',750)
    move(g,'down',1750)
    g.mines=[{x:118.9,y:37.6,sx:1,sy:1}]
    for(let i=0;i<50;i+=ms) tick(g,ms)
    assert.equal(g.captures[0].ids.length,13912)
    assert.deepEqual([g.mines[0].x,g.mines[0].y],[122,38])
  }
})

test('Filling the last open strip removes only the mine inside it',()=>{
  const g=createGame()
  fixedMines(g,9,190)
  Object.assign(g.settings,{minTiles:0,playerCollision:false,trailCollision:false})
  move(g,'left',2775)
  move(g,'down',2700)
  move(g,'left',25)
  move(g,'up',2625)
  assert.deepEqual(g.mines.map(m=>m.x),[190])
  assert.equal(g.bursts[0].kind,'mine')
})

test('Protecting Pip leaves the trail vulnerable; infinite lives only prevent life loss',()=>{
  const g=createGame()
  Object.assign(g.settings,{frozen:true,playerCollision:false,infiniteLives:true})
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  move(g,'down',500)
  assert.notEqual(g.hitAt,null)
  assert.equal(g.lives,3)
  Object.assign(g.settings,{mineCount:4,trailCollision:false})
  command(g,'restart')
  assert.equal(g.mines.length,4)
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  move(g,'down',500)
  assert.equal(g.hitAt,null)
  assert.equal(g.player.y,24)
})

test('Mines pass through each other and freezing them does not stop Pip',()=>{
  const g=createGame()
  g.mines=[{x:40,y:40,sx:1,sy:1},{x:50,y:40,sx:-1,sy:1}]
  g.settings.mineSpeed=10*Math.SQRT2
  move(g,'right',1000)
  assert.ok(Math.abs(g.mines[0].x-50)<1e-6 && Math.abs(g.mines[1].x-40)<1e-6)
  g.settings.frozen=true
  const before=structuredClone(g.mines)
  tick(g,500)
  assert.deepEqual(g.mines.map(m=>m.x),before.map(m=>m.x))
  assert.equal(g.player.x,180)
})

test('Pip cannot reverse when a turn is queued just before entering the first trail cell',()=>{
  const g=createGame()
  fixedMines(g,20)
  move(g,'down',90)
  move(g,'up',35)
  assert.deepEqual(position(g.player),[120,9])
})

test('Contact in the first trail cell counts immediately',()=>{
  const g=createGame()
  g.settings.frozen=true
  g.mines=[{x:120,y:10,sx:1,sy:1}]
  move(g,'down',100)
  assert.equal(g.lives,2)
})

test('Two simultaneous hits as the cut closes cost one life and prevent capture',()=>{
  const g=createGame()
  g.mines=[]
  move(g,'down',2675)
  g.settings.mineSpeed=20*Math.SQRT2
  g.mines=[40,60].map(y=>({x:117.6,y,sx:1,sy:1}))
  tick(g,25)
  assert.equal(g.lives,2)
  assert.equal(progress(g.field),0)
  assert.ok(Math.abs(g.hitAt-2700)<1e-6)
})

test('Mines wait for the first move and keep both occupied sides hidden',()=>{
  const g=createGame(), initial=structuredClone(g.mines)
  tick(g,1000)
  assert.deepEqual(g.mines,initial)
  fixedMines(g,30,190)
  move(g,'down',2700)
  assert.equal(g.captures[0].ids.length,104)
})

test('A moving mine hits the trail at the same time regardless of frame rate',()=>{
  for (const ms of [25,1500]) {
    const g=createGame()
    g.settings.mineSpeed=20*Math.SQRT2
    g.mines=[{x:91.9,y:48,sx:1,sy:-1}]
    command(g,'down')
    for(let t=0;t<1500;t+=ms) tick(g,ms)
    assert.ok(Math.abs(g.hitAt-1310)<1e-6)
    assert.ok(Math.abs(g.mines[0].x-118.1)<1e-6)
    assert.equal(g.lives,2)
  }
})

function finishLevel(g) {
  fixedMines(g,20)
  // Halve the remaining area three times: 50%, 75%, 87.5%.
  move(g,'down',2700)
  move(g,'left',1400)
  move(g,'up',2625)
  assert.equal(progress(g.field),75)
  move(g,'left',700)
  move(g,'down',2625)
  assert.equal(progress(g.field),87.5)
}

test('Capturing at least 80% ends the level and starts the next one on a fresh field', () => {
  const g = createGame()
  g.settings.grid = true
  for (const level of [1,2,3]) {
    finishLevel(g)
    move(g,'left',400)
    assert.deepEqual(position(g.player),[36,112])
    assert.equal(g.captures.length,0)
    assert.equal(g.level,level)
    command(g,'pause')
    tick(g,5000)
    assert.equal(progress(g.field),87.5)
    command(g,'pause')
    tick(g,1500)
    assert.equal(g.level,level+1)
    assert.equal(g.lives,[4,5,5][level-1])
    assert.equal(progress(g.field),0)
    assert.equal(g.settings.grid,true)
    assert.deepEqual(position(g.player),[120,4])
    assert.equal(g.player.moving,false)
  }
})

test('Restart cancels the level transition', () => {
  const g = createGame()
  finishLevel(g)
  tick(g,500)
  command(g,'restart')
  tick(g,3000)
  assert.equal(g.level,1)
  assert.equal(progress(g.field),0)
})

test('Input between frames takes effect only at its timestamp', () => {
  const g = createGame()
  command(g,'down',0)
  command(g,'right',110)
  tick(g,40)
  assert.deepEqual(position(g.player),[121,9])
})

test('With self-collision disabled, the trail follows Pip through crossings', () => {
  const g = createGame()
  fixedMines(g,20)
  g.settings.selfCollision = false
  for (const [dir,ms] of [['down',600],['right',250],['up',250],['left',250],['up',150],['left',250]]) move(g,dir,ms)
  for (let i=1; i<g.trail.length; i++) {
    assert.ok([1,240].includes(Math.abs(g.trail[i]-g.trail[i-1])))
  }
  move(g,'up',150)
  const ids = g.captures[0].ids
  assert.equal(new Set(ids).size,ids.length)
})

test('A straight cut produces the same result at different frame rates', () => {
  for (const dt of [1,20,100,2700]) {
    const g = createGame()
    fixedMines(g,20)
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

test('Reversals and self-collisions are handled during long frames', () => {
  for (const enabled of [true,false]) {
    const g = createGame()
    fixedMines(g,20)
    g.settings.selfCollision = enabled
    move(g,'down',200)
    move(g,'up',25)
    assert.equal(g.player.y,13)
    move(g,'right',75)
    move(g,'up',50)
    move(g,'left',150)
    assert.equal(g.lives,enabled ? 2 : 3)
    if (enabled) {
      tick(g,400)
      assert.deepEqual(position(g.player),[120,4])
      assert.equal(g.trail.length,0)
    } else assert.deepEqual(position(g.player),[117,11])
    assert.equal(progress(g.field),0)
  }
})

test('Pause, life loss, game over and restart',()=>{
  const g=createGame()
  g.settings.frozen=true
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  for(const left of [2,1,0]) {
    move(g,'down',350)
    assert.equal(g.lives,left)
    command(g,'hide')
    tick(g,2000)
    assert.notEqual(g.hitAt,null)
    command(g,'pause')
    command(g,'left')
    tick(g,400)
    assert.equal(g.gameOver,left===0)
    if(left) assert.deepEqual(position(g.player),[120,4])
  }
  command(g,'restart')
  assert.equal(g.lives,3)
  assert.equal(g.gameOver,false)
  move(g,'down',50)
  assert.equal(g.player.y,6)
})

test('Restarting during a hit effect clears the hit',()=>{
  const g=createGame()
  fixedMines(g,120)
  move(g,'down',850)
  assert.equal(g.bursts.length,1)
  command(g,'restart')
  tick(g,500)
  assert.equal(g.lives,3)
  assert.equal(g.bursts.length,0)
  assert.equal(g.trail.length,0)
})

test('An angled cut without a split captures only the trail; restart clears it', () => {
  const g = createGame()
  fixedMines(g,20)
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
