import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, command, startLevel, tick } from '../js/game.js'
import { position } from '../js/player.js'
import { spawnBonus, isBlinking } from '../js/bonus.js'

function move(g,dir,ms) {
  command(g,dir)
  tick(g,ms)
}

function place(g,type,x=120,y=4) {
  spawnBonus(g,type)
  Object.assign(g.bonus.item,{x,y})
}

test('Timed effects collected on the winning cut expire before the next level',()=>{
  for (const type of ['freeze','turbo','ghost']) {
    const g=createGame()
    g.mines=[]
    place(g,type,180,60)
    move(g,'down',2700)
    assert.equal(g.bonus.active.type,type)
    const next=g.bonus.next-g.bonus.time
    tick(g,1900)
    assert.equal(g.level,2)
    assert.equal(g.bonus.active,null)
    assert.equal(g.bonus.next-g.bonus.time,next)
    assert.equal(g.lives,4)
    const x=g.mines[0].x
    move(g,'right',100)
    assert.notEqual(g.mines[0].x,x)
    assert.equal(g.player.x,124)
  }
})

test('A fractional spawn timestamp cannot stall the clock on expiry',()=>{
  const g=createGame(()=>.5)
  move(g,'left',3400.1)
  spawnBonus(g,'life')
  tick(g,13000)
  assert.equal(g.bonus.item,null)
  tick(g,1)
  assert.ok(g.bonus.time>16401)
})

test('One pickup every 30 seconds of play, steady for 10 s and blinking for 3 s',()=>{
  const g=createGame(()=>.5)
  tick(g,50000)
  move(g,'left',29999)
  assert.equal(g.bonus.item,null)
  tick(g,1)
  const item=g.bonus.item
  assert.ok(item)
  command(g,'pause');tick(g,30000);command(g,'pause')
  tick(g,9999)
  assert.equal(g.bonus.item,item)
  assert.equal(isBlinking(g.bonus),false)
  tick(g,1)
  assert.equal(isBlinking(g.bonus),true)
  tick(g,2999)
  assert.equal(g.bonus.item,item)
  tick(g,1)
  assert.equal(g.bonus.item,null)
  tick(g,16999)
  assert.equal(g.bonus.item,null)
  tick(g,1)
  assert.ok(g.bonus.item)
})

test('Pip can collect a blinking life on the border, up to five lives',()=>{
  const g=createGame()
  move(g,'left',3000)
  for (const lives of [4,5,5]) {
    place(g,'life',20,4)
    tick(g,10100)
    move(g,'right',500)
    assert.equal(g.lives,lives)
    assert.equal(g.bonus.item,null)
    move(g,'left',500)
  }
})

test('Turbo doubles only Pip for eight seconds, including between frames',()=>{
  const g=createGame()
  g.mines=[{x:30,y:30,sx:1,sy:1}]
  place(g,'turbo')
  move(g,'right',500)
  assert.deepEqual(position(g.player),[160,4])
  assert.ok(Math.abs(g.mines[0].x-30-12/Math.SQRT2)<1e-6)
  tick(g,7400)
  move(g,'left',200)
  assert.deepEqual(position(g.player),[223,4])
  assert.equal(g.settings.speed,40)
})

test('Ghost protects Pip and the trail, including self-crossings, for five seconds',()=>{
  const g=createGame()
  g.settings.frozen=true
  g.mines=[{x:120,y:20,sx:1,sy:1}]
  place(g,'ghost')
  move(g,'down',600);move(g,'right',250);move(g,'up',250);move(g,'left',300)
  assert.equal(g.lives,3)
  assert.equal(g.hitAt,null)
  tick(g,1000)
  assert.equal(g.bonus.active.type,'ghost')
  assert.equal(g.settings.selfCollision,true)
})

test('Freeze holds mines, rotors and Rivet for five seconds without changing debug settings',()=>{
  const g=createGame()
  startLevel(g,6)
  place(g,'freeze')
  const coords=()=>[...g.mines,...g.rotors,g.rivet].map(({x,y})=>[x,y])
  const before=coords()
  move(g,'right',5000)
  assert.deepEqual(coords(),before)
  assert.equal(g.settings.frozen,false)
  tick(g,100)
  coords().forEach((p,i)=>assert.notDeepEqual(p,before[i]))
})

test('Only Pip or a newly captured region can collect a bonus',()=>{
  const g=createGame()
  g.mines=[{x:40,y:40,sx:1,sy:1}]
  place(g,'life',40,40)
  move(g,'down',2700)
  assert.equal(g.lives,3)
  assert.ok(g.bonus.item)
  command(g,'restart')
  g.mines=[{x:40,y:40,sx:1,sy:1}]
  place(g,'life',180,60)
  move(g,'down',2700)
  assert.equal(g.lives,4)
  assert.equal(g.bonus.item,null)
})
