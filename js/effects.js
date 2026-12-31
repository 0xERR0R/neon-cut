import { WIDTH, TILE, MOSAIC_MS, BURST_MS, colors } from './config.js'

export function drawBurst(ctx,burst,now) {
  const age = Math.min(1,(now-burst.at)/BURST_MS)
  ctx.save()
  ctx.translate(burst.x+.5,burst.y+.5)
  ctx.globalAlpha = 1-age
  const color = burst.kind === 'mine' ? '#ff4761' : colors.trail
  const spread = burst.kind === 'repair' ? .4 : burst.kind === 'blast' ? burst.size*TILE/16 : 1
  if (burst.kind === 'blast') {
    const side=burst.size*TILE
    ctx.fillStyle='#ff6334aa'
    ctx.fillRect(-side/2,-side/2,side,side)
    ctx.beginPath()
    ctx.arc(0,0,side*Math.sqrt(age)*.5,0,2*Math.PI)
    ctx.fillStyle='#ffdf78'
    ctx.fill()
  }
  for (let i=0; i<20; i++) {
    ctx.rotate(Math.PI/10)
    ctx.fillStyle = i%3 ? color : '#fff3d8'
    const radius = (2-age)*age*(6+i%4*2)*spread
    ctx.fillRect(radius,-.25,1.4-age,.5)
  }
  ctx.restore()
}

const growMs = 100

export function mosaic(ids, at, random = Math.random) {
  const tiles = new Map()
  for (const id of ids) {
    const x = Math.floor((id % WIDTH) / TILE) * TILE
    const y = Math.floor(id / WIDTH / TILE) * TILE
    const key = y * WIDTH + x
    if (!tiles.has(key)) {
      tiles.set(key, { x, y, ids: [], start: at + random() * (MOSAIC_MS - growMs) })
    }
    tiles.get(key).ids.push(id)
  }
  return [...tiles.values()]
}

export function scale(tile, now) {
  return Math.max(0, Math.min(1, (now - tile.start) / growMs))
}
