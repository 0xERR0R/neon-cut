import { MINE_RADIUS, WIDTH, HEIGHT, TILE } from './config.js'
import { REVEALED } from './field.js'

const EPS = 1e-9

// First contact on two simultaneous linear paths, in fractions of the step.
export function circleHit(a0,a1,b0,b1,radius) {
  const x = a0[0]-b0[0], y = a0[1]-b0[1]
  const dx = a1[0]-b1[0]-x, dy = a1[1]-b1[1]-y
  const c = x*x + y*y - radius*radius
  if (c <= EPS) return 0
  const dot = x*dx + y*dy, v2 = dx*dx + dy*dy
  const disc = dot*dot - v2*c
  if (dot >= 0 || disc < -EPS) return Infinity
  const t = c / (-dot + Math.sqrt(Math.max(0,disc)))
  return t <= 1+EPS ? Math.min(1,t) : Infinity
}

// A trail is a rectangle with round caps. Its tip may grow from `to` to `tip`.
export function trailHit(a,b,from,to,radius,tip=to) {
  const u = from[0] === tip[0] ? 1 : 0, v = 1-u
  const sign = Math.sign(tip[u]-from[u]) || 1
  const offset = a[v]-from[v]
  const first = Math.max(0,Math.abs(offset)-radius)
  const t = first ? first / Math.abs(b[v]-a[v]) : 0
  if (t > 1+EPS || Math.abs(offset+t*(b[v]-a[v])) > radius+EPS) return Infinity
  const along = a[u]+t*(b[u]-a[u])
  if ((along-from[u])*sign >= -EPS && (along-to[u]-t*(tip[u]-to[u]))*sign <= EPS) {
    return Math.min(t,1)
  }
  return Math.min(circleHit(a,b,from,from,radius), circleHit(a,b,to,tip,radius))
}

export function fits(field,x,y) {
  for (let j=Math.round(y)-2; j<=Math.round(y)+2; j++) {
    for (let i=Math.round(x)-2; i<=Math.round(x)+2; i++) {
      if (field.cells[j*WIDTH+i] !== REVEALED) continue
      const dx = Math.max(0,Math.abs(x-i)-.5), dy = Math.max(0,Math.abs(y-j)-.5)
      if (dx*dx+dy*dy < MINE_RADIUS**2-EPS) return false
    }
  }
  return true
}

// Sweep a circle against approaching faces and the three reachable corner arcs.
export function wallHit(field,{x,y,sx,sy,kind},distance) {
  const rotor = kind === 'rotor'
  const ex = x+sx*distance, ey = y+sy*distance
  const left = Math.max(0,Math.floor(Math.min(x,ex)-2))
  const right = Math.min(WIDTH-1,Math.ceil(Math.max(x,ex)+2))
  const top = Math.max(0,Math.floor(Math.min(y,ey)-2))
  const bottom = Math.min(HEIGHT-1,Math.ceil(Math.max(y,ey)+2))
  let at = Infinity, flipX = false, flipY = false
  function record(d, horizontal, vertical) {
    if (d < -EPS || d > distance+EPS || d > at+EPS) return
    if (d < at-EPS) flipX = flipY = false
    at = Math.max(0,Math.min(distance,d))
    flipX ||= horizontal
    flipY ||= vertical
  }
  function corner(cx,cy,farX,farY) {
    const disc = 2*MINE_RADIUS**2-(cx-cy)**2
    if (disc <= EPS) return
    const d = (cx+cy-Math.sqrt(disc))/2
    // The contact must lie outside both faces meeting at this corner.
    if ((farX ? d<cx : d>cx) || (farY ? d<cy : d>cy)) return
    record(d, cx>=cy-EPS, cy>=cx-EPS)
  }
  if (rotor) {
    // Keep the entire sprite inside the canvas, including the blade tips.
    const margin = TILE/2 - .5
    record(sx < 0 ? x-margin : WIDTH-1-margin-x,true,false)
    record(sy < 0 ? y-margin : HEIGHT-1-margin-y,false,true)
  }
  for (let j=top; j<=bottom; j++) {
    for (let i=left; i<=right; i++) {
      const revealed = field.cells[j*WIDTH+i] === REVEALED
      if (rotor ? revealed : !revealed) continue
      const dx = (i-x)*sx-.5, dy = (j-y)*sy-.5
      const tx = dx-MINE_RADIUS, ty = dy-MINE_RADIUS
      if (tx>=dy-EPS && tx<=dy+1+EPS) record(tx,true,false)
      if (ty>=dx-EPS && ty<=dx+1+EPS) record(ty,false,true)
      corner(dx,dy,false,false)
      corner(dx+1,dy,true,false)
      corner(dx,dy+1,false,true)
    }
  }
  return {at,flipX,flipY}
}
