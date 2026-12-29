import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { DisplayClock, motion } from "./motion"
import { open } from "./engine"
import { mixedArmor } from "./courses"

// Exercise the packaged Wasm with synthetic refresh timestamps. Every display
// must end up with identical planner state and distinct intermediate frames.
const reference = await open(mixedArmor, 0)
try {
  reference.advance(60)
  for (const hz of [30, 60, 90, 120, 144]) {
    const world = await open(mixedArmor, 0)
    try {
      const clock = new DisplayClock()
      const poses = motion(world)
      const samples = new Set<number>()
      let tick = 0
      for (let i = 0; i <= 2 * hz; i++) {
        const steps = clock.frame((1000 * i) / hz, world.hz, world.duration - tick)
        if (steps) tick = poses.advance(steps)
        const drawn = poses.sample(clock.fraction)
        if (i > hz) samples.add(drawn[0].x)
      }
      assert.equal(tick, 60)
      assert.equal(clock.fps, hz)
      assert.equal(samples.size, hz)
      assert.deepEqual(world.units, reference.units)
      clock.restart(false)
      assert.equal(clock.frame(100000, 30, 60), 0)
      clock.restart(true)
      assert.equal(clock.fraction, 1)
      assert.deepEqual(poses.sample(clock.fraction), reference.units)
      clock.frame(0, 120, 60)
      assert.equal(clock.frame(500, 120, 60), 8)
      assert.equal(clock.frame(520, 120, 1), 1)
      assert.equal(clock.fraction, 1)
    } finally {
      world.close()
    }
  }

  const unit = { ...reference.units[0], angle: 3.13, x: 0 }
  const poses = motion({
    units: [unit],
    advance(n) {
      unit.x += n
      unit.angle = unit.x >= 4 ? -3.13 : 3.13
      return unit.x
    },
  })
  poses.advance(4)
  const [mid] = poses.sample(0.5)
  assert.equal(mid.x, 3.5)
  assert.ok(Math.abs(mid.angle - Math.PI) < 1e-6)
} finally {
  reference.close()
}

// The offline replay viewer ships as a classic, self-contained script.
const absent = -2147483648
const start = Int32Array.from([0, 0, 3130, absent, 0, 0, 10, 0, 0, 20, 0, 0])
const end = Int32Array.from([60, 30, -3130, 30, 0, 0, absent, 0, 0, 5000, 0, 0])
const displayed: Float64Array = runInNewContext(
  readFileSync("../src/replay/draw.js", "utf8") + "\ndisplayPoses(pane, [0,1,2,3])",
  {
    width: 1,
    height: 1,
    scene: { rules: {} },
    grid: { cell: 10 },
    hz: 30,
    pane: {
      frames: [
        { tick: 0, poses: start },
        { tick: 3, poses: end },
      ],
    },
    frame: 0,
    clock: 1.5,
    actors: Array(4).fill([0, 0, 0, 60]),
    present: (poses: Int32Array, id: number) => poses[3 * id] !== absent,
  },
)
assert.equal(displayed[0], 30)
assert.equal(displayed[1], 15)
assert.ok(Math.abs(displayed[2] - 1000 * Math.PI) < 0.001)
assert.deepEqual([...displayed.slice(3)], [...start.slice(3)])
console.log("Verified smooth playback at 30, 60, 90, 120 and 144 Hz")
