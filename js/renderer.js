import { WIDTH, HEIGHT, TILE, colors, MINE_RADIUS, PIP_RADIUS } from './config.js'
import { REVEALED } from './field.js'
import { position } from './player.js'
import { drawBurst, mosaic, scale } from './effects.js'
import { STRIKE_MS } from './rivet.js'
import { COUNTDOWN } from './fuse.js'
import { bonuses, BONUS_RADIUS, isBlinking } from './bonus.js'

const backgrounds = new WeakMap()
const animations = new WeakMap()
const xOf = id => id % WIDTH
const yOf = id => Math.floor(id / WIDTH)

const symbols = {
  life: 'M0 6 L-5 1 C-10 -5 -3 -9 0 -4 C3 -9 10 -5 5 1Z',
  turbo: 'M1 -7 L-5 1 H-1 L-3 7 6 -2 H2 L4 -7Z',
  ghost: 'M-6 6 V-1 A6 6 0 0 1 6 -1 V6 L3 4 0 6 -3 4Z M-4 -2 H-2 V1 H-4Z M2 -2 H4 V1 H2Z',
  freeze: 'M0 -7V7 M-6 -3.5L6 3.5 M-6 3.5L6 -3.5'
}

function drawBonus(ctx,bonus) {
  const {item,time} = bonus
  const age = time-item.born
  const {color} = bonuses[item.type]
  ctx.save()
  ctx.translate(item.x+.5,item.y+.5)
  ctx.scale(BONUS_RADIUS/10,BONUS_RADIUS/10)
  if (isBlinking(bonus) && age%400 < 200) ctx.globalAlpha = .18
  const glow = ctx.createRadialGradient(0,0,6,0,0,16+2*Math.sin(age*.007))
  glow.addColorStop(0,color+'c0')
  glow.addColorStop(1,color+'00')
  ctx.fillStyle = glow
  ctx.fillRect(-18,-18,36,36)
  ctx.beginPath()
  for (let i=0;i<6;i++) ctx.lineTo(10*Math.sin(i*Math.PI/3),10*Math.cos(i*Math.PI/3))
  ctx.closePath()
  ctx.fillStyle = '#09122c'
  ctx.fill()
  ctx.lineWidth = 1.25
  ctx.strokeStyle = ctx.fillStyle = color
  ctx.stroke()
  const symbol = new Path2D(symbols[item.type])
  if (item.type === 'freeze') {
    ctx.lineWidth = 2
    ctx.stroke(symbol)
  } else ctx.fill(symbol,'evenodd')
  ctx.restore()
}

let mineSprite
function drawMines(ctx,game) {
  const size = Math.ceil(ctx.canvas.width / WIDTH * TILE * 2)
  if (mineSprite?.width !== size) {
    mineSprite = document.createElement('canvas')
    mineSprite.width = mineSprite.height = size
    const s = mineSprite.getContext('2d')
    s.translate(size/2,size/2)
    s.scale(size/40,size/40)
    const glow = s.createRadialGradient(0,0,4,0,0,16)
    glow.addColorStop(0,'#ff3344bb')
    glow.addColorStop(1,'#ff334400')
    s.fillStyle = glow
    s.fillRect(-16,-16,32,32)
    s.fillStyle = '#ff8999'
    for (let i=0;i<8;i++) {
      s.beginPath()
      s.moveTo(-2.2,-6)
      s.lineTo(0,-10)
      s.lineTo(2.2,-6)
      s.fill()
      s.rotate(Math.PI/4)
    }
    for (const [radius,color] of [[7.2,'#ff5269'],[4.4,'#741332'],[2.5,'#fff5cd']]) {
      s.beginPath()
      s.arc(0,0,radius,0,2*Math.PI)
      s.fillStyle = color
      s.fill()
    }
  }
  for (const m of game.mines) {
    ctx.save()
    ctx.translate(m.x+.5,m.y+.5)
    ctx.rotate(game.timeMs*.0009)
    ctx.drawImage(mineSprite,-TILE,-TILE,2*TILE,2*TILE)
    ctx.restore()
  }
}

function drawRotor(ctx,rotor,timeMs) {
  ctx.save()
  ctx.translate(rotor.x+.5,rotor.y+.5)
  ctx.scale(TILE/20,TILE/20)
  const glow = ctx.createRadialGradient(0,0,4,0,0,21)
  glow.addColorStop(0,'#c044ff')
  glow.addColorStop(.45,'#ad30ffa6')
  glow.addColorStop(1,'#a221ff00')
  ctx.fillStyle = glow
  ctx.fillRect(-21,-21,42,42)
  ctx.rotate(timeMs*.0024)
  ctx.fillStyle = '#f6e5ff'
  ctx.strokeStyle = '#df91ff'
  ctx.lineWidth = .7
  for (let i=0;i<4;i++) {
    ctx.beginPath()
    ctx.moveTo(-2,-3)
    ctx.lineTo(-3,-9)
    ctx.quadraticCurveTo(1,-11,7,-7)
    ctx.lineTo(2,-7)
    ctx.lineTo(2,-3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.rotate(Math.PI/2)
  }
  ctx.beginPath()
  ctx.arc(0,0,4.3,0,2*Math.PI)
  ctx.fillStyle = '#180d39'
  ctx.strokeStyle = '#b88fff'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0,0,2.4,0,2*Math.PI)
  ctx.fillStyle = '#ffcb58'
  ctx.fill()
  ctx.restore()
}

function drawRivet(ctx,rivet) {
  const {x,y,dx,dy,action} = rivet
  const strike = action?.type === 'strike' ? 1-action.remaining/STRIKE_MS : 0
  if (strike) {
    ctx.fillStyle = `rgba(255,131,27,${.18+.65*strike})`
    ctx.fillRect(action.x+.15,action.y+.15,TILE-.3,TILE-.3)
  }
  ctx.save()
  ctx.translate(x+.5,y+.5)
  ctx.rotate(Math.atan2(dy,dx))
  ctx.scale(TILE/20,TILE/20)
  function box(x,y,w,h,r,color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fill()
  }
  const glow = ctx.createRadialGradient(0,0,6,0,0,18)
  glow.addColorStop(0,'#ff7600bb')
  glow.addColorStop(1,'#ff760000')
  ctx.fillStyle = glow
  ctx.fillRect(-18,-18,36,36)
  box(-7,-7,14,14,2,'#ff7028')
  for (const side of [-7,7]) {
    box(-9,side-3,18,6,2,'#10182f')
    for (let n=0;n<6;n++) box(-8+n*3,side-2,1.6,4,.3,'#cde6ff')
  }
  box(-6,-6,12,12,6,'#10182f')
  box(-5,-5,10,10,5,'#ff7028')
  const reach = 7*strike**3
  ctx.rotate((1-strike)*.25)
  box(5,-1.4,7+reach,2.8,.7,'#eafaff')
  box(0,-2.5,10,5,1,'#ff7028')
  box(-2.6,-2.6,5.2,5.2,2.6,'#ffcb32')
  box(11+reach,-5,4,10,.8,'#ffcb32')
  for (let n=-4;n<=4;n+=4) box(12+reach,n,2,1.6,.2,'#10182f')
  ctx.restore()
}

function drawFuse(ctx,g) {
  const f=g.fuse
  ctx.save()
  ctx.translate(f.x+.5,f.y+.5)
  ctx.rotate(Math.atan2(f.dy,f.dx))
  ctx.scale(TILE/20,TILE/20)
  function box(x,y,w,h,r,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fill()
  }
  const glow=ctx.createRadialGradient(0,0,5,0,0,17)
  glow.addColorStop(0,'#aeff50bc')
  glow.addColorStop(1,'#aeff5000')
  ctx.fillStyle=glow
  ctx.fillRect(-18,-18,36,36)
  for (const y of [-7,7]) {
    box(-9,y-3,18,6,2,'#10182f')
    for (let i=0;i<5;i++) box(-8+i*3.5,y-2,2,4,.5,'#cde6ff')
  }
  box(-8,-6,16,12,2,'#aeff50')
  box(5,-4,4,8,1,'#10182f')
  box(6,-3,2,6,1,'#fff')
  box(-7,-5,10,10,5,'#10182f')
  if (!g.bomb) {
    const ready=f.elapsed>=g.settings.bombInterval*1000-1500
    const r=ready ? 3.4+.8*Math.sin(f.elapsed*.016) : 3.2
    box(-2-r,-r,2*r,2*r,r,'#ff5257')
    box(-4,-2,2,2,1,'white')
  }
  ctx.restore()
}

function drawBomb(ctx,bomb) {
  const size=bomb.size*TILE
  const ratio=bomb.remaining/COUNTDOWN
  ctx.save()
  ctx.translate(bomb.x+.5,bomb.y+.5)
  ctx.fillStyle=`rgba(255,45,65,${.17+.09*Math.sin(bomb.remaining*.013)})`
  ctx.fillRect(-size/2,-size/2,size,size)
  ctx.strokeStyle='#ff7776'
  ctx.lineWidth=.36
  ctx.setLineDash([1.2,.8])
  ctx.strokeRect(-size/2,-size/2,size,size)
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.arc(0,0,3,0,2*Math.PI)
  ctx.fillStyle='#080e27'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0,0,2.8,-Math.PI/2,ratio*2*Math.PI-Math.PI/2)
  ctx.strokeStyle=ratio>1/3?'#ffc359':'#ff5162'
  ctx.stroke()
  ctx.scale(.1,.1)
  ctx.fillStyle='white'
  ctx.font='bold 34px monospace'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(Math.ceil(bomb.remaining/1000),0,1)
  ctx.restore()
}

function tile(ctx, x, y, size) {
  const width = (TILE - .42) * size
  const inset = (TILE - width) / 2
  ctx.fillStyle = colors.tile
  ctx.fillRect(x+inset, y+inset, width, width)
  ctx.fillStyle = '#54e9ff35'
  ctx.fillRect(x+inset, y+inset, width, Math.min(.25,width))
}

function drawTile(ctx, t, size) {
  if (t.ids.length === TILE*TILE) return tile(ctx,t.x,t.y,size)
  ctx.save()
  ctx.beginPath()
  for (const id of t.ids) ctx.rect(xOf(id),yOf(id),1,1)
  ctx.clip()
  tile(ctx,t.x,t.y,size)
  ctx.restore()
}

// Store finished tiles once. The cache belongs to the canvas, not the game:
// resizing or skipping an entire animation must still show all captured cells.
function settle(layer, t) {
  drawTile(layer.ctx,t,1)
  for (const id of t.ids) layer.painted[id] = 1
}

function updateTerrain(layer, game) {
  const { cells } = game.field
  if (layer.repairs !== game.field.repairs) {
    // A tile can be repaired and recaptured between frames. Invalidate the
    // old pixels even if the current field already shows the new capture.
    for (const [id,revision] of game.field.repairedTiles) {
      if (revision <= layer.repairs) continue
      const x = xOf(id), y = yOf(id)
      layer.ctx.fillStyle = colors.sea
      layer.ctx.fillRect(x,y,TILE,TILE)
      layer.ctx.fillStyle = colors.dot
      layer.ctx.fillRect(x+TILE/2-.22,y+TILE/2-.22,.44,.44)
      for (let j=y;j<y+TILE;j++) layer.painted.fill(0,j*WIDTH+x,j*WIDTH+x+TILE)
    }
    layer.repairs = game.field.repairs
  }
  const pending = new Uint8Array(cells.length)
  layer.growing = []
  for (const capture of game.captures) {
    if (!animations.has(capture)) animations.set(capture, mosaic(capture.ids,capture.at))
    for (const t of animations.get(capture)) {
      if (layer.painted[t.ids[0]]) continue
      layer.growing.push(t)
      for (const id of t.ids) pending[id] = 1
    }
  }
  const missing = []
  const edges = new Path2D()
  for (let i=0; i<cells.length; i++) {
    if (cells[i] === REVEALED) {
      if (!layer.painted[i] && !pending[i]) missing.push(i)
      continue
    }
    const x = xOf(i), y = yOf(i)
    if (cells[i-1] === REVEALED) { edges.moveTo(x,y); edges.lineTo(x,y+1) }
    if (cells[i+1] === REVEALED) { edges.moveTo(x+1,y); edges.lineTo(x+1,y+1) }
    if (cells[i-WIDTH] === REVEALED) { edges.moveTo(x,y); edges.lineTo(x+1,y) }
    if (cells[i+WIDTH] === REVEALED) { edges.moveTo(x,y+1); edges.lineTo(x+1,y+1) }
  }
  for (const t of mosaic(missing,0,()=>0)) settle(layer,t)
  layer.edges = edges
  layer.captures = game.captures
}

function robot(ctx, x, y, facing) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate({right:0, down:1, left:2, up:3}[facing]*Math.PI/2)
  // Pip spans 22 drawing units including the antenna.
  ctx.scale(TILE / 22, TILE / 22)
  function box(x,y,w,h,r,color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fill()
  }
  const halo = ctx.createRadialGradient(0,0,6,0,0,19)
  halo.addColorStop(0, '#ffbe4980')
  halo.addColorStop(1, '#ffbe4900')
  ctx.fillStyle = halo
  ctx.fillRect(-19,-19,38,38)
  box(-12,-1,6,2,1,colors.trail)
  box(-13,-2,4,4,2,colors.trail)
  for (const dy of [-11,7]) box(-8,dy,12,4,2,colors.trail)
  box(-9,-8,18,16,5,'#fff')
  box(-3,-6,11,12,4,'#041831')
  for (const dy of [-4,1]) box(1,dy,3,3,1.5,colors.edge)
  ctx.restore()
}

function drawGrid(ctx) {
  ctx.beginPath()
  for (let x=1; x<WIDTH; x++) { ctx.moveTo(x,0); ctx.lineTo(x,HEIGHT) }
  for (let y=1; y<HEIGHT; y++) { ctx.moveTo(0,y); ctx.lineTo(WIDTH,y) }
  ctx.strokeStyle = '#94dfff44'
  ctx.lineWidth = .12
  ctx.stroke()
}

function createLayer(canvas, field) {
  const image = document.createElement('canvas')
  image.width = canvas.width
  image.height = canvas.height
  const ctx = image.getContext('2d')
  ctx.setTransform(image.width/WIDTH,0,0,image.height/HEIGHT,0,0)
  ctx.fillStyle = colors.sea
  ctx.fillRect(0,0,WIDTH,HEIGHT)
  ctx.fillStyle = colors.dot
  for (let y=2; y<HEIGHT; y+=TILE) {
    for (let x=2; x<WIDTH; x+=TILE) ctx.fillRect(x-.22,y-.22,.44,.44)
  }
  const layer = { image, ctx, field, repairs:field.repairs, painted: new Uint8Array(field.cells.length) }
  backgrounds.set(canvas,layer)
  return layer
}

function drawField(canvas, ctx, game) {
  let layer = backgrounds.get(canvas)
  if (!layer || layer.field !== game.field || layer.image.width !== canvas.width) {
    layer = createLayer(canvas,game.field)
  }
  if (layer.captures !== game.captures || layer.repairs !== game.field.repairs) updateTerrain(layer,game)
  const tiles = layer.growing
  for (let i=tiles.length-1; i>=0; i--) {
    if (scale(tiles[i],game.timeMs) < 1) continue
    settle(layer,tiles[i])
    tiles[i] = tiles[tiles.length-1]
    tiles.pop()
  }
  ctx.resetTransform()
  ctx.drawImage(layer.image,0,0)
  ctx.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0)
  for (const t of tiles) {
    const size = scale(t,game.timeMs)
    if (size) drawTile(ctx,t,size)
  }
  ctx.strokeStyle = colors.edge
  ctx.lineWidth = 1.6
  ctx.globalAlpha = .14
  ctx.stroke(layer.edges)
  ctx.globalAlpha = 1
  ctx.lineWidth = .48
  ctx.stroke(layer.edges)
}

export function render(canvas, game) {
  const width = Math.round(canvas.getBoundingClientRect().width * devicePixelRatio)
  if (!width) return
  if (canvas.width !== width || canvas.height !== Math.round(width/2)) {
    canvas.width = width
    canvas.height = Math.round(width/2)
  }
  const ctx = canvas.getContext('2d')
  drawField(canvas,ctx,game)
  if (game.settings.grid) drawGrid(ctx)
  if (game.bomb) drawBomb(ctx,game.bomb)
  if (game.bonus.item) drawBonus(ctx,game.bonus)
  const [x,y] = position(game.player).map(v => v+.5)
  if (game.trail.length) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(xOf(game.safe)+.5,yOf(game.safe)+.5)
    for (const id of game.trail) ctx.lineTo(xOf(id)+.5,yOf(id)+.5)
    ctx.lineTo(x,y)
    ctx.strokeStyle = game.hitAt === null ? colors.trail : '#ff3458'
    ctx.lineWidth = TILE / 2
    ctx.globalAlpha = .15
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.lineWidth = TILE / 4
    ctx.stroke()
    ctx.restore()
  }
  drawMines(ctx,game)
  for (const rotor of game.rotors) drawRotor(ctx,rotor,game.timeMs)
  if (game.rivet) drawRivet(ctx,game.rivet)
  if (game.fuse) drawFuse(ctx,game)
  const showPip = game.hitAt === null && !game.gameOver
  if (showPip) {
    ctx.save()
    if (game.bonus.active?.type === 'ghost') ctx.globalAlpha = .55
    robot(ctx,x,y,game.player.pending ?? game.player.facing)
    ctx.restore()
  }
  if (game.settings.showHitboxes) {
    ctx.beginPath()
    const enemies = [...game.mines,...game.rotors]
    if (game.rivet) enemies.push(game.rivet)
    if (game.fuse) enemies.push(game.fuse)
    for (const m of enemies) {
      ctx.moveTo(m.x+.5+MINE_RADIUS,m.y+.5)
      ctx.arc(m.x+.5,m.y+.5,MINE_RADIUS,0,Math.PI*2)
    }
    if (showPip) {
      ctx.moveTo(x+PIP_RADIUS,y)
      ctx.arc(x,y,PIP_RADIUS,0,Math.PI*2)
    }
    ctx.lineWidth = .3
    ctx.strokeStyle = '#83ff50'
    ctx.stroke()
  }
  for (const b of game.bursts) drawBurst(ctx,b,game.timeMs)
}
