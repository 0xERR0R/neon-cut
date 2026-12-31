import { WIDTH, HEIGHT, TILE, BORDER, PIP_RADIUS, MINE_RADIUS } from './config.js'
import { REVEALED, reopenTile } from './field.js'
import { position } from './player.js'
import { spawnRotor } from './enemies.js'
import { spawnRivet } from './rivet.js'

const cols = WIDTH/TILE, rows = HEIGHT/TILE, rim = BORDER/TILE
const center = (TILE-1)/2
const directions = [[1,0],[0,1],[-1,0],[0,-1]]
export const COUNTDOWN = 3000

export function spawnFuse() {
  return {x:43*TILE+center,y:BORDER-TILE+center,dx:1,dy:0,action:null,elapsed:0}
}

function overlaps(b,x,y,radius=0) {
  const half = b.size*TILE/2
  const dx = Math.abs(b.x-x)-half, dy = Math.abs(b.y-y)-half
  return Math.hypot(Math.max(0,dx),Math.max(0,dy)) <= radius
}

export function protectSpawn(g) {
  if (g.bomb && overlaps(g.bomb,g.player.x,g.player.y,PIP_RADIUS)) {
    g.bomb.remaining=COUNTDOWN
  }
}

// Count exposed cells, including partial tiles. Score only the interior;
// the permanent border is traversable but never contributes to a blast.
function route(g) {
  const {fuse:f,bomb,field,settings} = g
  const count = new Uint8Array(cols*rows)
  for (let i=0;i<field.cells.length;i++) {
    if (field.cells[i]===REVEALED) count[Math.floor(i/(WIDTH*TILE))*cols+Math.floor(i%WIDTH/TILE)]++
  }
  const radius = (settings.blastSize-1)/2
  const minimum = Math.ceil(settings.blastSize**2*.48)*TILE*TILE
  const x = (f.x-center)/TILE, y = (f.y-center)/TILE
  const queue = [{x,y,first:null}]
  const seen = new Uint8Array(count.length)
  seen[y*cols+x] = 1
  let best = null, score = minimum-1, patrol = null
  // Breadth-first order breaks equal scores in favor of the shortest route.
  for (let k=0;k<queue.length;k++) {
    const node = queue[k], {x:tx,y:ty} = node
    const outside = !bomb || !overlaps(bomb,tx*TILE+center,ty*TILE+center)
    if (outside) {
      let total = 0
      for (let j=Math.max(rim,ty-radius);j<=Math.min(rows-rim-1,ty+radius);j++) {
        for (let i=Math.max(rim,tx-radius);i<=Math.min(cols-rim-1,tx+radius);i++) total+=count[j*cols+i]
      }
      if (total>score) { best=node; score=total }
      if (score===settings.blastSize**2*TILE*TILE) break
      if (!patrol && (tx<rim || ty<rim || tx>=cols-rim || ty>=rows-rim)) patrol=node
    }
    for (const dir of directions) {
      const nx=tx+dir[0], ny=ty+dir[1], id=ny*cols+nx
      if (nx<0 || nx>=cols || ny<0 || ny>=rows || seen[id] || count[id]!==TILE*TILE) continue
      seen[id]=1
      queue.push({x:nx,y:ny,first:node.first ?? dir})
    }
  }
  if (best) return {dir:best.first,ready:!best.first}
  if (patrol?.first) return {dir:patrol.first}
  const low=rim-1, right=cols-rim, bottom=rows-rim
  if (y===low && x<right) return {dir:[1,0]}
  if (x===right && y<bottom) return {dir:[0,1]}
  if (y===bottom && x>low) return {dir:[-1,0]}
  if (x===low && y>low) return {dir:[0,-1]}
  return {dir:queue[1]?.first}
}

export function planFuse(g) {
  const f = g.fuse
  if (!f.action) {
    const {dir,ready} = route(g)
    const [dx,dy] = dir ?? [0,0]
    if (dir) { f.dx=dx; f.dy=dy }
    const duration = TILE*2000/g.settings.speed
    const wait = g.settings.bombInterval*1000-f.elapsed
    f.action = {x:f.x+dx*TILE,y:f.y+dy*TILE,ready,
      remaining:ready && !g.bomb ? Math.min(duration,Math.max(0,wait)) : duration}
  }
  return Math.min(f.action.remaining,g.bomb?.remaining ?? Infinity)
}

export function fusePosition(f,ms) {
  const a=f.action
  if (!a || !a.remaining) return [f.x,f.y]
  return [f.x+(a.x-f.x)*ms/a.remaining,f.y+(a.y-f.y)*ms/a.remaining]
}

function detonate(g,at) {
  const b=g.bomb
  g.bomb=null
  g.bursts.push({...b,kind:'blast',at})
  const touches = enemy => overlaps(b,enemy.x,enemy.y,MINE_RADIUS)
  const destroyed = enemy => {
    if (!g.settings.friendlyFire || !touches(enemy)) return false
    g.bursts.push({x:enemy.x,y:enemy.y,at,kind:'mine'})
    return true
  }
  g.mines=g.mines.filter(m=>!destroyed(m))
  g.rotors=g.rotors.filter(r=>!destroyed(r))
  if (g.rivet && destroyed(g.rivet)) g.rivet=null
  const pipHit = overlaps(b,...position(g.player),PIP_RADIUS)
  const onTrail = id => overlaps(b,id%WIDTH,Math.floor(id/WIDTH))
  const trailHit = g.trail.length>0 && (onTrail(g.safe) || g.trail.some(onTrail))
  const damage = g.settings.bombDamage && g.bonus.active?.type!=='ghost'
  const left=b.x+.5-b.size*TILE/2, top=b.y+.5-b.size*TILE/2
  for (let y=top;y<top+b.size*TILE;y+=TILE) {
    for (let x=left;x<left+b.size*TILE;x+=TILE) {
      // Protected Pip needs solid ground until it can start a new trail.
      if (!damage && !g.trail.length && g.player.x>=x && g.player.x<x+TILE && g.player.y>=y && g.player.y<y+TILE) continue
      reopenTile(g.field,x,y)
    }
  }
  if (g.captures.length) {
    g.captures=g.captures.map(c=>({...c,ids:c.ids.filter(id=>g.field.cells[id]===REVEALED)}))
  }
  // Survivors must not continue along a route that has just been destroyed.
  if (touches(g.fuse) || (g.fuse.action && touches(g.fuse.action))) {
    g.fuse=spawnFuse()
    g.fuse.elapsed=COUNTDOWN
  }
  if (g.rivet && (touches(g.rivet) || (g.rivet.action && touches(g.rivet.action)))) g.rivet=spawnRivet()
  g.rotors=g.rotors.map((r,i)=>touches(r)?spawnRotor(i):r)
  return damage && (pipHit || trailHit)
}

// Advance only to the next tile center or detonation, whichever happens first.
export function advanceFuse(g,ms,at) {
  const f=g.fuse, a=f.action
  const [x,y]=fusePosition(f,ms)
  f.x=x; f.y=y; f.elapsed+=ms
  a.remaining-=ms
  if (g.bomb) {
    g.bomb.remaining-=ms
    if (g.bomb.remaining<=1e-8) {
      if (a.remaining<=1e-8) { f.x=a.x; f.y=a.y; f.action=null }
      return detonate(g,at)
    }
  }
  if (a.remaining>1e-8) return false
  f.x=a.x; f.y=a.y; f.action=null
  if (a.ready && !g.bomb && f.elapsed>=g.settings.bombInterval*1000-1e-8 && route(g).ready) {
    g.bomb={x:f.x,y:f.y,size:g.settings.blastSize,remaining:COUNTDOWN}
    f.elapsed=0
  }
  return false
}
