import { WIDTH, HEIGHT, BORDER } from './config.js'

const margin = BORDER / 2

const delta = { down:[0,1], up:[0,-1], left:[-1,0], right:[1,0] }
const opposite = { down:'up', up:'down', left:'right', right:'left' }

export function createPlayer() {
  return { x: WIDTH/2, y: margin, facing: 'down', moving: false, fraction: 0, pending: null }
}

export function turn(p, dir, cutting) {
  if (cutting && dir === opposite[p.facing]) return
  if (p.fraction) p.pending = dir
  else p.facing = dir
  p.moving = true
}

export function position(p) {
  const [dx,dy] = delta[p.facing]
  return [p.x + dx*p.fraction, p.y + dy*p.fraction]
}

export function advance(p, distance, enter) {
  while (p.moving && distance > 0) {
    const [dx,dy] = delta[p.facing]
    const x = p.x + dx, y = p.y + dy
    if (x < margin || y < margin || x >= WIDTH-margin || y >= HEIGHT-margin) {
      p.moving = false
      return
    }
    if (distance + p.fraction < 1 - 1e-10) {
      p.fraction += distance
      return
    }
    distance -= 1 - p.fraction
    if (distance < 1e-10) distance = 0
    p.fraction = 0
    p.x = x
    p.y = y
    if (!enter(y * WIDTH + x, distance)) {
      p.moving = false
      p.pending = null
      return
    }
    if (p.pending) {
      p.facing = p.pending
      p.pending = null
    }
  }
}
