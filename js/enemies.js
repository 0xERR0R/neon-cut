import { WIDTH, HEIGHT, BORDER, TILE } from './config.js'
import { fits, wallHit } from './collision.js'
import { HIDDEN, groups } from './field.js'

export const mineCell = m => Math.round(m.y)*WIDTH + Math.round(m.x)

// Walk the grid boundaries in flight order, including short visits between
// two adjacent trail segments. A corner crossing changes both axes at once.
export function rememberSide(field,mine,segments) {
  for (const {from:[x,y],to:[ex,ey]} of segments) {
    let i = Math.round(x), j = Math.round(y)
    const sx = Math.sign(ex-x), sy = Math.sign(ey-y)
    const length = Math.max(Math.abs(ex-x),Math.abs(ey-y))
    let dx = sx ? (i+.5*sx-x)*sx : Infinity
    let dy = sy ? (j+.5*sy-y)*sy : Infinity
    for (;;) {
      const id = j*WIDTH+i
      if (field.cells[id] === HIDDEN) mine.lastHidden = id
      const next = Math.min(dx,dy)
      if (next >= length-1e-9) break
      if (dx <= next+1e-9) { i+=sx; dx++ }
      if (dy <= next+1e-9) { j+=sy; dy++ }
    }
  }
}

function nearest(mine, ids, field) {
  let best, distance = Infinity
  for (const id of ids) {
    const x = id%WIDTH, y = Math.floor(id/WIDTH)
    const d = (mine.x-x)**2 + (mine.y-y)**2
    if (d > distance || (d === distance && id >= best)) continue
    if (field && !fits(field,x,y)) continue
    best = id
    distance = d
  }
  return best
}

export function assignMines(parts,mines,trail) {
  const labels = new Int32Array(WIDTH*HEIGHT).fill(-1)
  const occupants = parts.map((part,index) => {
    for (const id of part) labels[id] = index
    return []
  })
  for (const mine of mines) {
    const id = mineCell(mine)
    let index = labels[id]
    if (index < 0 && trail.includes(id) && parts.length) {
      index = labels[mine.lastHidden]
      if (!(index >= 0)) index = labels[nearest(mine,parts.flat())]
    }
    if (index >= 0) occupants[index].push(mine)
  }
  return occupants
}

export function fitMine(field,mine,part) {
  if (fits(field,mine.x,mine.y)) return
  const free = nearest(mine,part,field)
  const id = free ?? nearest(mine,part)
  mine.x = id%WIDTH
  mine.y = Math.floor(id/WIDTH)
  mine.trapped = free === undefined
}

// Keep trapped mines on their own side of every completed cut.
export function moveMineFromSpawn(field,mine,player,clearance) {
  const region = groups(field,mineCell(mine))
  const candidates = region.filter(id =>
    Math.hypot(id%WIDTH-player.x,Math.floor(id/WIDTH)-player.y) >= clearance)
  const id = nearest(mine,candidates,field)
  if (id === undefined) return
  mine.x = id%WIDTH
  mine.y = Math.floor(id/WIDTH)
  mine.trapped = false
}

export function spawnRotor(index) {
  return index === 0
    ? { kind:'rotor', x:WIDTH*.75, y:HEIGHT-1-BORDER/2, sx:-1, sy:-1 }
    : { kind:'rotor', x:WIDTH*.25, y:BORDER/2, sx:1, sy:1 }
}

export function flight(field,enemy,speed,ms) {
  const end = {...enemy}, segments = []
  const rate = enemy.trapped ? 0 : speed / Math.SQRT2 / 1000
  let t0 = 0, blocked = 0
  while (t0 < ms) {
    const from = [end.x,end.y]
    if (!rate || blocked >= 4) {
      segments.push({from,to:from,t0,t1:ms})
      break
    }
    const distance = (ms-t0)*rate
    const {at,flipX,flipY} = wallHit(field,end,distance)
    const step = Math.min(at,distance)
    const t1 = step === distance ? ms : t0 + step/rate
    end.x += end.sx*step
    end.y += end.sy*step
    if (t1 > t0) segments.push({from,to:[end.x,end.y],t0,t1})
    if (flipX) end.sx *= -1
    if (flipY) end.sy *= -1
    blocked = step < 1e-9 ? blocked+1 : 0
    t0 = t1
  }
  return {end,segments}
}

export function spawnMines(count, player, random = Math.random) {
  const mines = []
  const min = BORDER + TILE/2 - .5
  const maxX = WIDTH - 1 - min, maxY = HEIGHT - 1 - min
  function place(x,y) {
    if (Math.hypot(x-player.x,y-player.y) < 6*TILE) return false
    if (mines.some(m => Math.hypot(x-m.x,y-m.y) < 4*TILE)) return false
    mines.push({ x, y, sx: random()<.5 ? -1 : 1, sy: random()<.5 ? -1 : 1 })
    return true
  }
  for (let i=0; i<count; i++) {
    for (let attempt=0; attempt<64; attempt++) {
      if (place(min+random()*(maxX-min), min+random()*(maxY-min))) break
    }
    if (mines.length === i) {
      for (let y=min; y<=maxY && mines.length===i; y+=4*TILE) {
        for (let x=min; x<=maxX; x+=4*TILE) if (place(x,y)) break
      }
    }
  }
  return mines
}
