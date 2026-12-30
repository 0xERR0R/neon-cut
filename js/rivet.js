import { WIDTH, HEIGHT, TILE, BORDER, MOSAIC_MS, MINE_RADIUS } from './config.js'
import { HIDDEN, REVEALED, TRAIL } from './field.js'
import { position } from './player.js'

const STEP_MS = 200
export const STRIKE_MS = 550
const center = (TILE-1)/2
const directions = [[1,0],[0,-1],[-1,0],[0,1]]

export function spawnRivet(right = false) {
  return {
    x: (right ? WIDTH-23*TILE : 22*TILE)+center, y: HEIGHT-BORDER+center,
    dx: right ? -1 : 1, dy: 0, action: null
  }
}

// Tile coordinates refer to the top-left logical cell. Partial tiles can be
// dismantled, but the tracks may only drive across fully revealed tiles.
function inspect(cells,x,y) {
  let count = 0, exposed = false, trail = false
  for (let j=y;j<y+TILE;j++) {
    for (let i=x;i<x+TILE;i++) {
      const id = j*WIDTH+i
      if (cells[id] === TRAIL) trail = true
      if (cells[id] !== REVEALED) continue
      count++
      if (cells[id-1] === HIDDEN || cells[id+1] === HIDDEN ||
          cells[id-WIDTH] === HIDDEN || cells[id+WIDTH] === HIDDEN) exposed = true
    }
  }
  const inside = x>=BORDER && x<WIDTH-BORDER && y>=BORDER && y<HEIGHT-BORDER
  return {passable: count===TILE*TILE, target: inside && exposed && !trail}
}

function protectedTile(g,x,y) {
  const near = (px,py,r) => Math.abs(px-x-center)<TILE/2+r && Math.abs(py-y-center)<TILE/2+r
  if (near(...position(g.player),1) || g.rotors.some(r=>near(r.x,r.y,MINE_RADIUS))) return true
  return g.trail.length && near(g.safe%WIDTH,Math.floor(g.safe/WIDTH),0)
}

// Breadth-first search for the nearest reachable work site. Remember just
// the first move: new cuts may change the route before the next tile.
function route(g,x,y) {
  const queue = [{x,y,first:null}]
  const seen = new Set([y*WIDTH+x])
  for (let k=0;k<queue.length;k++) {
    const node = queue[k]
    for (const [dx,dy] of directions) {
      const tx = node.x+dx*TILE, ty = node.y+dy*TILE
      if (tx<0 || tx>=WIDTH || ty<0 || ty>=HEIGHT) continue
      const id = ty*WIDTH+tx
      if (seen.has(id)) continue
      seen.add(id)
      const info = inspect(g.field.cells,tx,ty)
      if (info.target && !protectedTile(g,tx,ty)) {
        return node.first ?? {type:'strike',dx,dy,x:tx,y:ty,remaining:STRIKE_MS}
      }
      if (info.passable) queue.push({x:tx,y:ty,first:node.first ?? [dx,dy]})
    }
  }
  // Patrol the inner lane of the permanent border until there is work.
  const low = BORDER-TILE
  if (y===HEIGHT-BORDER && x<WIDTH-BORDER) return [1,0]
  if (x===WIDTH-BORDER && y>low) return [0,-1]
  if (y===low && x>low) return [-1,0]
  if (x===low && y<HEIGHT-BORDER) return [0,1]
  return null
}

export function planRivet(g) {
  const r = g.rivet
  if (r.action) return r.action.remaining
  const next = route(g,r.x-center,r.y-center)
  if (next?.type === 'strike') {
    r.action = next
  } else {
    const [dx,dy] = next ?? [0,0]
    r.action = {type:'move',dx,dy,x:r.x+dx*TILE,y:r.y+dy*TILE,remaining:STEP_MS}
  }
  if (r.action.dx || r.action.dy) {
    r.dx = r.action.dx
    r.dy = r.action.dy
  }
  return r.action.remaining
}

export function rivetPosition(r,ms) {
  const a = r.action
  if (!a || a.type !== 'move') return [r.x,r.y]
  const ratio = ms/a.remaining
  return [r.x+(a.x-r.x)*ratio,r.y+(a.y-r.y)*ratio]
}

export function advanceRivet(g,ms,at) {
  const r = g.rivet, a = r.action
  const [x,y] = rivetPosition(r,ms)
  r.x = x
  r.y = y
  a.remaining -= ms
  if (a.remaining > 1e-8) return
  r.action = null
  if (a.type === 'move') {
    r.x = a.x
    r.y = a.y
    return
  }
  // Recheck at impact: Pip, a rotor or a new capture may have arrived.
  if (g.completedAt !== null || g.hitAt !== null || protectedTile(g,a.x,a.y)) return
  if (g.captures.some(c=>at-c.at<MOSAIC_MS) || !inspect(g.field.cells,a.x,a.y).target) return
  for (let j=a.y;j<a.y+TILE;j++) {
    const start = j*WIDTH+a.x
    g.field.cells.fill(HIDDEN,start,start+TILE)
  }
  g.field.repairs++
  g.field.repairedTiles.set(a.y*WIDTH+a.x,g.field.repairs)
  g.bursts.push({kind:'repair',x:a.x+center,y:a.y+center,at})
}
