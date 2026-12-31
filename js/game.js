import { WIDTH, TILE, SPEED, MOSAIC_MS, LEVEL_GOAL, LEVEL_MESSAGE_MS, MINE_RADIUS, PIP_RADIUS, TRAIL_RADIUS, BURST_MS, MAX_LIVES } from './config.js'
import { HIDDEN, REVEALED, TRAIL, createField, groups, resolveParts, progress } from './field.js'
import { createPlayer, turn, advance, position } from './player.js'
import { spawnMines, spawnRotor, flight, assignMines, mineCell, fitMine, rememberSide, moveMineFromSpawn } from './enemies.js'
import { levelRules } from './levels.js'
import { circleHit, trailHit } from './collision.js'
import { spawnRivet, planRivet, rivetPosition, advanceRivet } from './rivet.js'
import { spawnFuse, planFuse, fusePosition, advanceFuse, protectSpawn } from './fuse.js'
import { createBonusState, collectBonus, pickupFraction, nextBonusEvent, advanceBonuses } from './bonus.js'

function newLevel(level, lives, settings, random) {
  const player = createPlayer()
  const rules = levelRules(level)
  const count = settings.mineCount ?? rules.count
  return {
    level, lives, settings, random, started: false, completedAt: null, bonus: createBonusState(),
    field: createField(), player, paused: false, timeMs: 0,
    trail: [], path: [], captures: [], safe: 0,
    mines: spawnMines(count,player,random),
    rotors: Array.from({length:rules.rotorCount},(_,i)=>spawnRotor(i)),
    rivet: rules.hasRivet ? spawnRivet() : null,
    fuse: rules.hasFuse ? spawnFuse() : null, bomb: null,
    hitAt: null, gameOver: false, bursts: []
  }
}

export function createGame(random = Math.random) {
  return newLevel(1,3,{
    speed: SPEED, grid: false, selfCollision: true,
    mineCount: null, mineSpeed: null, minTiles: 16, frozen: false,
    playerCollision: true, trailCollision: true, rotorCollision: true, rivetCollision: true,
    fuseCollision: true, bombDamage: true, friendlyFire: true, bombInterval: 8, blastSize: 5,
    infiniteLives: false, showHitboxes: false
  },random)
}

export function sync(g, now) {
  if (g.lastMs !== undefined) tick(g, now - g.lastMs)
  g.lastMs = now
}

export function startLevel(g,level) {
  if (!Number.isSafeInteger(level) || level < 1) return
  Object.assign(g,newLevel(level,3,g.settings,g.random))
}

export function command(g, action, now) {
  if (now !== undefined) sync(g, now)
  if (action === 'restart') startLevel(g,1)
  else if (g.gameOver) return
  else if (action === 'hide') g.paused = true
  else if (action === 'pause') g.paused = !g.paused
  else if (!g.paused && g.completedAt === null && g.hitAt === null) {
    g.started = true
    turn(g.player, action, g.trail.length > 0)
  }
}

function closeCut(g, at) {
  const seen = new Uint8Array(g.field.cells.length)
  const parts = []
  // Rivet may have changed connectivity since the cut started. Every affected
  // component shares an edge with the trail at the instant of closure.
  for (const cell of g.trail) {
    for (const id of [cell-1,cell+1,cell-WIDTH,cell+WIDTH]) {
      if (!seen[id] && g.field.cells[id] === HIDDEN) parts.push(groups(g.field,id,seen))
    }
  }
  const occupants = assignMines(parts,g.mines,g.trail)
  const result = resolveParts(parts,occupants,g.settings.minTiles)
  if (!parts.length) {
    // No adjacent cell survives when the trail fills an entire narrow pocket.
    for (const m of g.mines) if (g.field.cells[mineCell(m)] === TRAIL) result.eliminated.push(m)
  }
  const ids = [...new Set(g.trail), ...result.ids]
  const item = g.bonus.item
  if (item && ids.includes(item.y*WIDTH+item.x)) collectBonus(g)
  for (const id of ids) g.field.cells[id] = REVEALED
  for (const {x,y} of result.eliminated) g.bursts.push({x,y,at,kind:'mine'})
  g.mines = g.mines.filter(m => !result.eliminated.includes(m))
  occupants.forEach((list,i) => {
    for (const mine of list) if (g.mines.includes(mine)) fitMine(g.field,mine,parts[i])
  })
  // A new list invalidates the cached terrain, even if an entire effect
  // starts and ends between two frames.
  g.captures = [...g.captures, { ids, at }]
  g.trail = []
  g.path = []
}

function hit(g, at) {
  const [x,y] = position(g.player)
  g.bursts.push({x,y,at,kind:'pip'})
  g.hitAt = at
  g.player.moving = false
  g.player.pending = null
  if (!g.settings.infiniteLives) g.lives--
}

function finishHit(g) {
  for (const id of g.trail) g.field.cells[id] = HIDDEN
  g.trail = []
  g.path = []
  g.hitAt = null
  g.started = false
  g.gameOver = g.lives === 0
  if (g.gameOver) return

  g.player = createPlayer()
  protectSpawn(g)
  const clearance = 2*TILE
  const nearSpawn = enemy => Math.hypot(enemy.x-g.player.x,enemy.y-g.player.y) < clearance
  if (g.rivet && nearSpawn(g.rivet)) g.rivet = spawnRivet()
  if (g.fuse && nearSpawn(g.fuse)) g.fuse = spawnFuse()
  for (const [i,rotor] of g.rotors.entries()) {
    if (nearSpawn(rotor)) g.rotors[i] = spawnRotor(i)
  }
  for (const mine of g.mines) {
    if (nearSpawn(mine)) moveMineFromSpawn(g.field,mine,g.player,clearance)
  }
}

const point = id => [id%WIDTH,Math.floor(id/WIDTH)]

// Store only the corners for swept collisions, but keep the exact cell trail for cuts.
function extendPath(path,id) {
  const [x,y] = point(id)
  const a = path.at(-2), b = path.at(-1)
  if (a && ((a[0]===x && b[0]===x) || (a[1]===y && b[1]===y))) path.pop()
  path.push([x,y])
}

function enter(g, id, previous, at) {
  const { cells } = g.field
  if (cells[id] === HIDDEN) {
    if (!g.trail.length) {
      g.safe = previous
      g.path = [point(previous)]
    }
    cells[id] = TRAIL
    g.trail.push(id)
  } else if (cells[id] === TRAIL && g.settings.selfCollision && g.bonus.active?.type !== 'ghost') {
    hit(g,at)
    return false
  } else if (cells[id] === TRAIL) {
    g.trail.push(id)
  } else if (cells[id] === REVEALED && g.trail.length) {
    closeCut(g, at)
    if (progress(g.field) >= LEVEL_GOAL) {
      g.completedAt = at
      g.player.moving = false
      g.lives = Math.min(MAX_LIVES,g.lives+1)
      return false
    }
  }
  if (g.trail.length) extendPath(g.path,id)
  return true
}

function firstContact(g,segments,start,end,ms,rotor=false) {
  const pip = t => start.map((value,i) => value+(end[i]-value)*t/ms)
  for (const {from,to,t0,t1} of segments) {
    const p0 = pip(t0), p1 = pip(t1)
    let t = Infinity
    if (rotor || g.settings.playerCollision) t = circleHit(from,to,p0,p1,MINE_RADIUS+PIP_RADIUS)
    if (!rotor && g.settings.trailCollision) {
      const r = MINE_RADIUS+TRAIL_RADIUS
      for (let i=1;i<g.path.length;i++) {
        t = Math.min(t,trailHit(from,to,g.path[i-1],g.path[i],r))
      }
      t = Math.min(t,trailHit(from,to,g.path.at(-1),p0,r,p1))
    }
    if (t <= 1) return t0+t*(t1-t0)
  }
  return Infinity
}

function simulate(g,ms) {
  const mineSpeed = g.settings.mineSpeed ?? levelRules(g.level,g.settings.speed).speed
  let elapsed = 0
  while (ms-elapsed > 1e-8 && g.hitAt === null && g.completedAt === null) {
    // At most one cell entry per interval. A cut can change every subsequent bounce.
    const p = g.player
    const effect = g.bonus.active?.type
    const ghost = effect === 'ghost'
    const frozen = g.settings.frozen || effect === 'freeze'
    const speed = frozen ? 0 : mineSpeed
    const rotorSpeed = frozen ? 0 : g.settings.speed*.6
    const rate = g.settings.speed * (effect === 'turbo' ? 2 : 1) / 1000
    const working = g.rivet && !frozen
    const bombing = g.fuse && !frozen
    const fuseStep = bombing ? planFuse(g) : Infinity
    if (fuseStep <= 1e-8) {
      if (advanceFuse(g,0,g.timeMs+elapsed)) hit(g,g.timeMs+elapsed)
      continue
    }
    let dt = Math.min(ms-elapsed, (1-p.fraction)/rate, working ? planRivet(g) : Infinity, fuseStep, nextBonusEvent(g.bonus))
    const next = {...p, pending:null}
    let cell = null
    advance(next,dt*rate,id => { cell = id; return true })
    const item = g.bonus.item
    const pickup = item ? pickupFraction(item,position(p),position(next)) : Infinity
    if (pickup === 0) {
      collectBonus(g)
      continue
    }
    if (pickup < 1) {
      dt *= pickup
      Object.assign(next,p,{pending:null})
      cell = null
      advance(next,dt*rate,id => { cell = id; return true })
    }
    const paths = g.mines.map(m=>flight(g.field,m,speed,dt))
    const rotorPaths = g.rotors.map(r=>flight(g.field,r,rotorSpeed,dt))
    let contact = Infinity
    if (!ghost && g.trail.length) {
      const from = position(p), to = position(next)
      for (const path of paths) contact = Math.min(contact,firstContact(g,path.segments,from,to,dt))
    } else if (!ghost && rotorPaths.length && g.settings.rotorCollision) {
      const from = position(p), to = position(next)
      for (const path of rotorPaths) contact = Math.min(contact,firstContact(g,path.segments,from,to,dt,true))
    }
    if (!ghost && g.rivet && g.settings.rivetCollision) {
      const from = [g.rivet.x,g.rivet.y]
      const to = working ? rivetPosition(g.rivet,dt) : from
      const fraction = circleHit(from,to,position(p),position(next),MINE_RADIUS+PIP_RADIUS)
      contact = Math.min(contact,fraction*dt)
    }
    if (!ghost && g.fuse && g.settings.fuseCollision) {
      const from = [g.fuse.x,g.fuse.y]
      const to = bombing ? fusePosition(g.fuse,dt) : from
      contact = Math.min(contact,circleHit(from,to,position(p),position(next),MINE_RADIUS+PIP_RADIUS)*dt)
    }
    const step = Math.min(dt,contact)
    for (const [i,path] of rotorPaths.entries()) {
      g.rotors[i] = step < dt ? flight(g.field,g.rotors[i],rotorSpeed,step).end : path.end
    }
    for (const [i,m] of g.mines.entries()) {
      const path = step < dt ? flight(g.field,m,speed,step) : paths[i]
      rememberSide(g.field,path.end,path.segments)
      Object.assign(m,path.end)
    }
    elapsed += step
    advanceBonuses(g,step)
    const at = g.timeMs+elapsed
    if (contact <= dt) {
      advance(p,step*rate,()=>false)
      hit(g,at)
      if (working) advanceRivet(g,step,at)
      if (bombing) advanceFuse(g,step,at)
      break
    }
    const previous = p.y*WIDTH+p.x, pending = p.pending
    if (pickup <= 1 && g.bonus.item === item) collectBonus(g)
    Object.assign(p,next)
    // Resolve Rivet's movement before a blast can destroy or relocate it.
    const detonating = bombing && g.bomb && g.bomb.remaining <= step+1e-8
    if (working && detonating) advanceRivet(g,step,at)
    if (bombing && advanceFuse(g,step,at)) {
      hit(g,at)
      break
    }
    const entering = cell !== null && !g.trail.length && g.field.cells[cell] === HIDDEN
    if (cell !== null) enter(g,cell,previous,at)
    if (entering && g.bonus.active?.type !== 'ghost') {
      const r = Math.max(g.settings.playerCollision ? PIP_RADIUS : 0, g.settings.trailCollision ? TRAIL_RADIUS : 0)
      if (r && g.mines.some(m => Math.hypot(m.x-p.x,m.y-p.y) <= MINE_RADIUS+r)) hit(g,at)
    }
    if (pending && g.hitAt === null && g.completedAt === null) turn(p,pending,g.trail.length>0)
    if (working && !detonating) advanceRivet(g,step,at)
  }
}

export function tick(g, ms) {
  if (g.paused || g.gameOver) return
  if (g.started) simulate(g,ms)
  g.timeMs += ms
  if (g.bursts.length) g.bursts = g.bursts.filter(b => g.timeMs-b.at < BURST_MS)
  if (g.hitAt !== null && g.timeMs-g.hitAt >= BURST_MS) finishHit(g)
  if (g.captures.length && g.timeMs - g.captures[0].at >= MOSAIC_MS) {
    g.captures = g.captures.filter(c => g.timeMs - c.at < MOSAIC_MS)
  }
  if (g.completedAt !== null && g.timeMs - g.completedAt >= MOSAIC_MS + LEVEL_MESSAGE_MS) {
    const bonus = {...g.bonus,active:null}
    Object.assign(g, newLevel(g.level+1,g.lives,g.settings,g.random), {bonus})
  }
}
