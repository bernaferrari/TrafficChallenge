// Exercise the actual packaged binary and JS frame decoder before publishing.
import assert from "node:assert/strict"
import { courses } from "./courses"
import { Camera } from "./camera"
import { pickSquad } from "./units"
import { open, type World } from "./engine"

// Independent projection check on the live Wasm poses. A center-distance
// check misses the long side of a heavy tank when it swings around a scout.
function checkClearance(units: World["units"], run: string, tick: number, minimum: number) {
  for (let i = 0; i < units.length; i++) {
    const a = units[i]
    if (a.kind === "infantry") continue
    for (let j = 0; j < i; j++) {
      const b = units[j]
      if (b.kind === "infantry") continue
      const reach = a.halfLength + a.halfWidth + b.halfLength + b.halfWidth + minimum
      if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) continue
      const extent = (u: typeof a, axis: number) =>
        u.halfLength * Math.abs(Math.cos(u.angle - axis)) +
        u.halfWidth * Math.abs(Math.sin(u.angle - axis))
      const gap = (axis: number) =>
        Math.abs((b.x - a.x) * Math.cos(axis) + (b.y - a.y) * Math.sin(axis)) -
        extent(a, axis) -
        extent(b, axis)
      const distance = Math.max(
        gap(a.angle),
        gap(a.angle + Math.PI / 2),
        gap(b.angle),
        gap(b.angle + Math.PI / 2),
      )
      assert.ok(
        distance >= minimum,
        `${run} tick ${tick}, ${a.kind} ${i} and ${b.kind} ${j} have ${distance} clearance`,
      )
    }
  }
}

for (const [course, { id, count }] of courses.entries()) {
  for (let planner = 0; planner < 4; planner++) {
    const world = await open(course, planner)
    try {
      assert.equal(world.hz, 30)
      assert.equal(world.units.length, count)
      assert.equal(world.walls.length, world.cols * world.rows)
      if (id === "mixed-armor") {
        assert.deepEqual(
          world.groups.map(({ kind, length, width, speed }) => [kind, length, width, speed]),
          [
            ["light", 22, 14, 68],
            ["medium", 32, 20, 48],
            ["heavy", 44, 28, 30],
          ],
        )
      }
      if (id === "right-of-way") assert.equal(world.units.filter((a) => a.status === 3).length, 3)
      const start = structuredClone(world.units)
      assert.equal(world.advance(0), 0)
      assert.deepEqual(world.units, start)
      const inspect = world.units.some((a) => a.kind !== "infantry")
      const batch = inspect ? 1 : 8
      const minimum = planner === 0 ? 2 : world.units.some((a) => a.kind === "light") ? 1.5 : 0.1
      const run = `${id} planner ${planner}`
      if (inspect) checkClearance(world.units, run, 0, minimum)
      for (let t = 0; t < world.duration; t += batch) {
        const steps = Math.min(batch, world.duration - t)
        assert.equal(world.advance(steps), t + steps)
        if (inspect) checkClearance(world.units, run, t + steps, minimum)
      }
      if (id === "mixed-armor" && planner <= 1)
        assert.ok(world.settledAt > 0, "Mixed armor must still finish")
      assert.ok(world.units.some((a, i) => a.x !== start[i].x || a.y !== start[i].y))
      for (const a of world.units) {
        assert.ok(
          Number.isFinite(a.angle) &&
            a.x >= 0 &&
            a.y >= 0 &&
            a.x < world.width &&
            a.y < world.height,
        )
        assert.ok([0, 1, 2].includes(a.status))
      }
      assert.equal(
        world.settledAt > 0,
        world.units.every((a) => a.status === 1),
      )
      assert.ok(world.settledAt <= world.duration)
      if (id === "regroup") assert.equal(world.units[0].gx - start[0].gx, 367)
      if (id === "gate") {
        const before = structuredClone(world.units)
        assert.equal(world.aim(0, -10, 12), null)
        assert.equal(world.aim(0, 380, 215)?.[0], 0)
        const preview = world.aim(0, 140, 120)!
        assert.equal(preview.length, 1 + 3 * world.groups[0].count)
        assert.deepEqual([...preview.slice(0, 4)], [1, 120, 80, 0])
        world.advance(0)
        assert.deepEqual(world.units, before)
        assert.equal(world.order(0, 380, 215), false)
        assert.equal(world.order(0, 140, 120), true)
        assert.equal(world.advance(0), world.duration)
        assert.equal(world.settledAt, 0)
        assert.equal(world.units[0].gx, 120)
        assert.equal(world.units[0].gy, 80)
      }
    } finally {
      world.close()
    }
  }
}
// Rewind and replay a short player order. Backing is automatic here, so
// it must not latch the squad's manual override or rotate a single hull.
const field = await open(
  courses.findIndex((c) => c.id === "open"),
  0,
)
try {
  const before = structuredClone(field.units)
  const cx = before.reduce((sum, a) => sum + a.x, 0) / before.length
  const cy = before.reduce((sum, a) => sum + a.y, 0) / before.length
  assert.ok(field.order(0, cx - 20, cy))
  for (let tick = 0; tick < 60; tick++) {
    field.advance(1)
    assert.ok(field.units.every((a, i) => Math.abs(a.angle - before[i].angle) < 0.001))
  }
  assert.equal(field.reversed, 0)
  assert.ok(field.units.every((a, i) => a.x < before[i].x && a.status === 1))
  const after = structuredClone(field.units)
  field.seek(0)
  field.seek(60)
  assert.deepEqual(field.units, after)
} finally {
  field.close()
}

// The player can rescue a trapped column without changing the planner.
const rescue = await open(
  courses.findIndex((c) => c.id === "backout"),
  3,
)
try {
  rescue.reverse(0, true)
  for (let t = 0; t < rescue.duration; t += 8) rescue.advance(Math.min(8, rescue.duration - t))
  assert.ok(rescue.units.every((a) => a.status === 1))
} finally {
  rescue.close()
}
console.log(`Playground verified all ${courses.length * 4} course and planner combinations`)

const camera = new Camera(800, 400)
assert.deepEqual(camera.transform(400, 300), { scale: 0.5, left: 0, top: 50 })
camera.setZoom(2)
camera.pan(-9000, 9000)
assert.deepEqual(camera.transform(400, 300), { scale: 1, left: -400, top: 0 })
assert.deepEqual(camera.transform(800, 600), { scale: 2, left: -800, top: 0 })
camera.setZoom(1)
assert.deepEqual([camera.x, camera.y], [400, 200])

// A scrub replays accepted edits at the exact tick, including multiple changes
// at one tick. A failed order must never erase a future command.
const history = await open(
  courses.findIndex((c) => c.id === "gate"),
  0,
)
try {
  assert.throws(() => history.seek(1.5), RangeError)
  assert.throws(() => history.seek(history.end + 1), RangeError)
  history.advance(91)
  history.reverse(0, true)
  assert.ok(history.order(0, 140, 120))
  history.advance(20)
  history.reverse(0, false)
  history.advance(100)
  const after = structuredClone(history.units)
  assert.equal(history.end, history.duration + 91)
  history.seek(30)
  assert.equal(history.reversed, 0)
  assert.equal(history.order(0, -1, 0), false)
  history.seek(91)
  assert.equal(history.reversed, 1)
  assert.equal(history.units[0].gx, 120)
  history.seek(211)
  assert.deepEqual(history.units, after)
  assert.equal(history.reversed, 0)
  history.seek(0)
  history.reverse(0, true)
  history.seek(211)
  assert.equal(history.reversed, 1)
  assert.equal(history.end, history.duration)
  assert.notDeepEqual(history.units, after)
  assert.equal(history.undo(), 0)
  history.seek(211)
  assert.deepEqual(history.units, after)
  assert.equal(history.undo(), 111)
  history.seek(111)
  assert.equal(history.reversed, 1)
  assert.equal(history.undo(), 91)
  history.seek(91)
  assert.equal(history.reversed, 1)
  assert.equal(history.end, history.duration)
  assert.equal(history.undo(), 91)
  history.seek(91)
  assert.equal(history.reversed, 0)
  assert.equal(history.edited, false)
  assert.equal(history.canUndo, false)
  assert.equal(history.undo(), undefined)
  const tank = {
    ...history.units[0],
    x: 0,
    y: 0,
    angle: Math.PI / 2,
    halfWidth: 5,
    halfLength: 15,
    group: 0,
  }
  const neighbor = { ...tank, x: 14, group: 1 }
  assert.equal(pickSquad([tank], 0, 14, 0), 0)
  assert.equal(pickSquad([tank], 14, 0, 0), undefined)
  assert.equal(pickSquad([tank], 14, 0, 10), 0)
  assert.equal(pickSquad([tank, neighbor], 14, 0, 10), 1)
  assert.equal(pickSquad([neighbor, tank], 6, 0, 10), 0)
  assert.equal(pickSquad([neighbor, tank], -16, 0, 10), undefined)
} finally {
  history.close()
}
