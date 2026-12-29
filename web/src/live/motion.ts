import type { World } from "./engine"

// Keep simulation and display separate. Only the last pair of poses is needed,
// even when fast playback crosses several physics ticks between paints.
export function motion(world: Pick<World, "units" | "advance">) {
  const { units } = world
  const from = units.map(({ x, y, angle }) => ({ x, y, angle }))
  const visible = units.map((unit) => ({ ...unit }))

  function advance(steps: number) {
    if (steps > 1) world.advance(steps - 1)
    for (let i = 0; i < units.length; i++) {
      const a = units[i]
      from[i].x = a.x
      from[i].y = a.y
      from[i].angle = a.angle
    }
    return world.advance(1)
  }

  function sample(fraction: number) {
    if (fraction === 1) return units
    for (let i = 0; i < units.length; i++) {
      const a = from[i],
        b = units[i],
        pose = visible[i]
      pose.x = a.x + (b.x - a.x) * fraction
      pose.y = a.y + (b.y - a.y) * fraction
      const turn = b.angle - a.angle
      pose.angle = a.angle + (turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI) * fraction
      pose.status = b.status
      pose.gx = b.gx
      pose.gy = b.gy
    }
    return visible
  }
  return { advance, sample }
}

// One display clock drives both sides of a race. A suspended browser contributes
// no elapsed time, and a late frame can never trigger unlimited catch-up work.
export class DisplayClock {
  fraction = 1
  fps?: number
  private previous?: number
  private elapsed = 0
  private measuredAt = 0
  private paints = 0

  restart(exact: boolean) {
    this.previous = this.fps = undefined
    this.paints = 0
    if (exact) {
      this.fraction = 1
      this.elapsed = 0
    }
  }

  frame(now: number, ticksPerSecond: number, remaining: number) {
    if (this.previous === undefined) this.measuredAt = now
    else this.paints++
    if (now - this.measuredAt >= 1000) {
      this.fps = Math.round((1000 * this.paints) / (now - this.measuredAt))
      this.measuredAt = now
      this.paints = 0
    }

    const delta = Math.max(0, Math.min(100, now - (this.previous ?? now)))
    this.previous = now
    this.elapsed += (delta * ticksPerSecond) / 1000
    const steps = Math.min(8, remaining, Math.floor(this.elapsed + 1e-9))
    if (steps) this.elapsed = Math.max(0, this.elapsed - steps) % 1
    // Don't blend from stale poses after a pause, rewind or restart.
    if (steps || this.fraction < 1) this.fraction = steps === remaining ? 1 : this.elapsed
    return steps
  }
}
