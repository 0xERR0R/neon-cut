import { WIDTH, SPEED, MOSAIC_MS, LEVEL_GOAL, LEVEL_MESSAGE_MS } from './config.js'
import { HIDDEN, REVEALED, TRAIL, createField, groups, claim, progress } from './field.js'
import { createPlayer, turn, advance } from './player.js'

export function createGame() {
  return {
    level: 1, started: false, completedAt: null,
    field: createField(), player: createPlayer(), paused: false, timeMs: 0,
    trail: [], captures: [], region: [], safe: 0,
    settings: { speed: SPEED, grid: false, selfCollision: true }
  }
}

export function sync(g, now) {
  if (g.lastMs !== undefined) tick(g, now - g.lastMs)
  g.lastMs = now
}

export function command(g, action, now) {
  if (now !== undefined) sync(g, now)
  if (action === 'restart') Object.assign(g, createGame(), { settings: g.settings })
  else if (action === 'hide') g.paused = true
  else if (action === 'pause') g.paused = !g.paused
  else if (!g.paused && g.completedAt === null) {
    g.started = true
    turn(g.player, action, g.trail.length > 0)
  }
}

function closeCut(g, at) {
  const seen = new Uint8Array(g.field.cells.length)
  const parts = []
  for (const id of g.region) {
    if (!seen[id] && g.field.cells[id] === HIDDEN) parts.push(groups(g.field, id, seen))
  }
  const ids = [...new Set(g.trail), ...claim(parts)]
  for (const id of ids) g.field.cells[id] = REVEALED
  // A new list invalidates the cached terrain, even if an entire effect
  // starts and ends between two frames.
  g.captures = [...g.captures, { ids, at }]
  g.trail = []
  g.region = []
}

function enter(g, id, previous, at) {
  const { cells } = g.field
  if (cells[id] === HIDDEN) {
    if (!g.trail.length) {
      g.safe = previous
      g.region = groups(g.field, id)
      // Recheck reversal at the transition from the border into a cut.
      const pending = g.player.pending
      g.player.pending = null
      if (pending) turn(g.player, pending, true)
    }
    cells[id] = TRAIL
    g.trail.push(id)
  } else if (cells[id] === TRAIL && g.settings.selfCollision) {
    for (const i of g.trail) cells[i] = HIDDEN
    g.trail = []
    g.region = []
    g.player.x = g.safe % WIDTH
    g.player.y = Math.floor(g.safe / WIDTH)
    return false
  } else if (cells[id] === TRAIL) {
    g.trail.push(id)
  } else if (cells[id] === REVEALED && g.trail.length) {
    closeCut(g, at)
    if (progress(g.field) >= LEVEL_GOAL) {
      g.completedAt = at
      return false
    }
  }
  return true
}

export function tick(g, ms) {
  if (g.paused) return
  g.timeMs += ms
  const rate = g.settings.speed / 1000
  let previous = g.player.y * WIDTH + g.player.x
  advance(g.player, ms * rate, (id, rest) => {
    const proceed = enter(g, id, previous, g.timeMs - rest / rate)
    previous = id
    return proceed
  })
  if (g.captures.length && g.timeMs - g.captures[0].at >= MOSAIC_MS) {
    g.captures = g.captures.filter(c => g.timeMs - c.at < MOSAIC_MS)
  }
  if (g.completedAt !== null && g.timeMs - g.completedAt >= MOSAIC_MS + LEVEL_MESSAGE_MS) {
    Object.assign(g, createGame(), { level: g.level + 1, settings: g.settings })
  }
}
