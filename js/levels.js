import { SPEED } from './config.js'

const levels = [[2,.6],[3,.6],[3,.75],[4,.75],[4,.9],[5,.9]]

export function levelRules(level, playerSpeed = SPEED) {
  const [count, factor] = levels[Math.min(level, levels.length) - 1]
  const rotorCount = level >= 6 ? 2 : level >= 3 ? 1 : 0
  return { count, speed: playerSpeed * factor, rotorCount, hasRivet: level >= 4, hasFuse: level >= 7 }
}
