// This module is imported on demand. Bundling the bytes keeps file:// installations offline.
import bytes from "../../dist/demo.wasm"

interface Simulation {
  memory: WebAssembly.Memory
  demo_open(course: number, planner: number): number
  demo_close(handle: number): void
  demo_frame(handle: number, steps: number, reverseGroups: number): number
  demo_aim(handle: number, group: number, x: number, y: number): number
  demo_order(handle: number, group: number, x: number, y: number): number
}

// Eight header words, terrain cells, then one record per vehicle (Demo::snapshot).
const stride = 11
const kinds = ["medium", "car", "infantry", "light", "heavy"] as const
const compiled = WebAssembly.compile(bytes)
export async function open(course: number, planner: number) {
  const instance = await WebAssembly.instantiate(await compiled)
  const wasm = instance.exports as unknown as Simulation
  let handle = wasm.demo_open(course, planner)
  if (!handle) throw new Error("Invalid planner or course")
  let reverseGroups = 0
  function frame(steps: number) {
    const start = wasm.demo_frame(handle, steps, reverseGroups)
    // Rust can grow linear memory during a tick. Never reuse a detached view.
    return new Float32Array(wasm.memory.buffer, start)
  }
  const data = frame(0)
  const [cols, rows, cell, count, hz, duration] = data
  const offset = 8 + cols * rows
  const walls = data.slice(8, offset)
  let settledAt = data[7]
  const units = Array.from({ length: count }, (_, id) => {
    const start = offset + id * stride
    const [x, y, angle, gx, gy, halfLength, halfWidth, classId, group, status, speed] =
      data.subarray(start, start + stride)
    const kind = kinds[classId]
    if (!kind) throw new Error("Unknown unit class")
    return { x, y, angle, gx, gy, halfLength, halfWidth, kind, group, status, speed }
  })
  const groups = [...new Set(units.map((a) => a.group))].map((group) => {
    const members = units.filter((a) => a.group === group)
    const { kind, halfLength, halfWidth, speed } = members[0]
    return {
      id: group,
      count: members.length,
      kind,
      length: 2 * halfLength,
      width: 2 * halfWidth,
      speed,
    }
  })
  // Store only user input. Rewinding reconstructs planner state from the same
  // deterministic Wasm code. A new accepted edit replaces the future branch.
  type Edit = { tick: number; group: number } & ({ enabled: boolean } | { x: number; y: number })
  const edits: Edit[] = []
  // A command after a rewind replaces a branch. Save only its displaced
  // commands so undo can restore the original run, including future orders.
  const history: { index: number; displaced: Edit[] }[] = []
  let tick = 0,
    next = 0,
    end = duration
  function apply(edit: Edit) {
    if ("enabled" in edit) {
      if (edit.enabled) reverseGroups |= 1 << edit.group
      else reverseGroups &= ~(1 << edit.group)
      return true
    }
    return !!wasm.demo_order(handle, edit.group, edit.x, edit.y)
  }
  function lastOrder() {
    for (let i = edits.length - 1; i >= 0; i--) if ("x" in edits[i]) return edits[i].tick
    return 0
  }
  function record(edit: Edit) {
    if (!apply(edit)) return false
    history.push({ index: next, displaced: edits.splice(next) })
    if (history.length > 64) history.shift()
    edits.push(edit)
    next++
    end = lastOrder() + duration
    return true
  }
  function reset() {
    wasm.demo_close(handle)
    handle = wasm.demo_open(course, planner)
    tick = next = reverseGroups = 0
  }
  function undo() {
    const change = history.pop()
    if (!change) return
    const at = edits[change.index].tick
    edits.length = change.index
    for (const edit of change.displaced) edits.push(edit)
    end = lastOrder() + duration
    reset()
    // The session seeks in bounded chunks, including commands at tick zero.
    return at
  }
  function seek(target: number) {
    if (!Number.isInteger(target) || target < 0 || target > end) {
      throw new RangeError("Seek requires a tick within the current run")
    }
    if (target < tick) reset()
    let values: Float32Array
    do {
      while (edits[next]?.tick === tick) apply(edits[next++])
      // The bridge accepts up to eight steps and must stop at each edit.
      const stop = Math.min(target, edits[next]?.tick ?? target)
      values = frame(Math.min(8, stop - tick))
      tick = values[6]
    } while (tick < target || edits[next]?.tick === tick)
    for (let i = 0; i < count; i++) {
      const unit = units[i]
      const at = offset + i * stride
      unit.x = values[at]
      unit.y = values[at + 1]
      unit.angle = values[at + 2]
      unit.gx = values[at + 3]
      unit.gy = values[at + 4]
      unit.status = values[at + 9]
    }
    settledAt = values[7]
    return tick
  }
  return {
    width: cols * cell,
    height: rows * cell,
    cell,
    cols,
    rows,
    walls,
    units,
    groups,
    hz,
    duration,
    undo,
    get canUndo() {
      return history.length > 0
    },
    get edited() {
      return edits.length > 0
    },
    get settledAt() {
      return settledAt
    },
    get reversed() {
      return reverseGroups
    },
    get end() {
      return end
    },
    advance(steps: number) {
      return seek(tick + steps)
    },
    seek,
    reverse(group: number, enabled: boolean) {
      record({ tick, group, enabled })
    },
    aim(group: number, x: number, y: number) {
      const start = wasm.demo_aim(handle, group, x, y)
      if (!start) return null
      const n = groups.find((g) => g.id === group)!.count
      // Copy the small preview, which can outlive subsequent Wasm memory growth.
      return new Float32Array(wasm.memory.buffer, start, 1 + n * 3).slice()
    },
    order: (group: number, x: number, y: number) => record({ tick, group, x, y }),
    close: () => wasm.demo_close(handle),
  }
}

export type World = Awaited<ReturnType<typeof open>>
