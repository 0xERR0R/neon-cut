import { WIDTH, TILE, MOSAIC_MS } from './config.js'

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
