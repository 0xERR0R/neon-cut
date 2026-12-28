import { WIDTH, HEIGHT, BORDER } from './config.js'

export const HIDDEN = 0, REVEALED = 1, TRAIL = 2
const innerSize = (WIDTH - 2*BORDER) * (HEIGHT - 2*BORDER)

export function createField() {
  const cells = new Uint8Array(WIDTH * HEIGHT).fill(REVEALED)
  for (let y = BORDER; y < HEIGHT - BORDER; y++) {
    cells.fill(HIDDEN, y * WIDTH + BORDER, (y+1) * WIDTH - BORDER)
  }
  return { cells }
}

export function progress({ cells }) {
  let remaining = 0
  for (let i = 0; i < cells.length; i++) if (cells[i] !== REVEALED) remaining++
  return 100 * (innerSize - remaining) / innerSize
}

// Die aufgedeckten Randzellen begrenzen die Suche auch an Zeilenenden.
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

export function claim(parts) {
  let keep = []
  for (const part of parts) {
    if (part.length > keep.length ||
        (part.length === keep.length && Math.min(...part) < Math.min(...keep))) keep = part
  }
  return parts.filter(part => part !== keep).flat()
}
