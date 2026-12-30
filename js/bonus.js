import { WIDTH, HEIGHT, TILE, PIP_RADIUS, MAX_LIVES } from './config.js'
import { circleHit } from './collision.js'

const INTERVAL = 30000, STEADY = 10000
const LIFETIME = STEADY + 3000
export const BONUS_RADIUS = TILE * .75
export const bonuses = {
  life: { name:'Extra Life', color:'#ff6192', duration:0 },
  turbo: { name:'Turbo', color:'#ffda58', duration:8000 },
  ghost: { name:'Ghost', color:'#ce98ff', duration:5000 },
  freeze: { name:'Freeze', color:'#52efff', duration:5000 }
}
const types = Object.keys(bonuses)

export function createBonusState() {
  return { time:0, next:INTERVAL, item:null, active:null }
}

export function spawnBonus(g,type=types[Math.floor(g.random()*types.length)]) {
  const coordinate = size => BONUS_RADIUS + Math.floor(g.random()*(size-2*BONUS_RADIUS))
  g.bonus.item = {type,x:coordinate(WIDTH),y:coordinate(HEIGHT),born:g.bonus.time}
}

export function isBlinking({item,time}) {
  return !!item && time-item.born >= STEADY
}

export function collectBonus(g) {
  const b = g.bonus
  const {type} = b.item
  b.item = null
  if (type === 'life') g.lives = Math.min(MAX_LIVES,g.lives+1)
  else b.active = {type,until:b.time+bonuses[type].duration}
}

export function pickupFraction(item,from,to) {
  const center = [item.x,item.y]
  return circleHit(from,to,center,center,PIP_RADIUS+BONUS_RADIUS)
}

// Only active play advances this clock. Split long frames at each timed event.
export function nextBonusEvent(b) {
  return Math.min(b.next,b.item ? b.item.born+LIFETIME : Infinity,b.active?.until ?? Infinity)-b.time
}

export function advanceBonuses(g,ms) {
  const b = g.bonus
  b.time += ms
  if (b.active && b.time >= b.active.until) b.active = null
  if (b.item && b.time >= b.item.born+LIFETIME) b.item = null
  if (b.time >= b.next) {
    b.next += INTERVAL
    if (!b.item) spawnBonus(g)
  }
}
