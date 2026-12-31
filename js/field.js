import { WIDTH, HEIGHT, BORDER, TILE } from './config.js'

export function resolveParts(parts,occupants,minTiles=16) {
  const ids = [], eliminated = []
  parts.forEach((part,i) => {
    if (occupants[i].length && part.length >= minTiles*TILE*TILE) return
    ids.push(...part)
    eliminated.push(...occupants[i])
  })
  return {ids,eliminated}
}

export const HIDDEN = 0, REVEALED = 1, TRAIL = 2

export function reopenTile(field,x,y) {
  if (x<BORDER || y<BORDER || x>=WIDTH-BORDER || y>=HEIGHT-BORDER) return
  let changed = false
  for (let j=y;j<y+TILE;j++) {
    for (let i=x;i<x+TILE;i++) {
      const id = j*WIDTH+i
      if (field.cells[id] !== REVEALED) continue
      field.cells[id] = HIDDEN
      changed = true
    }
  }
  if (changed) field.repairedTiles.set(y*WIDTH+x,++field.repairs)
}
const innerSize = (WIDTH - 2*BORDER) * (HEIGHT - 2*BORDER)

export function createField() {
  const cells = new Uint8Array(WIDTH * HEIGHT).fill(REVEALED)
  for (let y = BORDER; y < HEIGHT - BORDER; y++) {
    cells.fill(HIDDEN, y * WIDTH + BORDER, (y+1) * WIDTH - BORDER)
  }
  return { cells, repairs: 0, repairedTiles: new Map() }
}

export function progress({ cells }) {
  let remaining = 0
  for (let i = 0; i < cells.length; i++) if (cells[i] !== REVEALED) remaining++
  return 100 * (innerSize - remaining) / innerSize
}

// The revealed border keeps the search from wrapping around at row boundaries.
export function groups({ cells }, seed, seen = new Uint8Array(cells.length)) {
  if (cells[seed] !== HIDDEN || seen[seed]) return []
  const queue = [seed]
  seen[seed] = 1
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]
    for (const n of [i-1, i+1, i-WIDTH, i+WIDTH]) {
      if (!seen[n] && cells[n] === HIDDEN) {
        seen[n] = 1
        queue.push(n)
      }
    }
  }
  return queue
}
