import assert from "node:assert/strict"
import { trialResults } from "./trials"

const pass = { module: "a.wasm", elapsed_seconds: 5, score: 80, failure: null }
const fail = { ...pass, module: null, failure: "missing submission" }
const round = {
  group_by: "model",
  evaluation: "test",
  starter_score: 55,
  budget_seconds: 10,
  agents: { B: { trials: [pass, fail] }, C: { trials: [fail, fail] }, A: { trials: [fail, pass] } },
}
const parsed = trialResults(round)
assert.deepEqual(
  parsed.rows.map((r) => [r.name, r.median, r.failed]),
  [
    ["A", 40, 1],
    ["B", 40, 1],
    ["C", 0, 2],
  ],
)
for (const group_by of [undefined, "agent", "planner"]) {
  assert.throws(() => trialResults({ ...round, group_by }), /model name/)
}
assert.ok(parsed.rows.every((row) => !("rank" in row)))
assert.throws(() => trialResults({ ...round, budget_seconds: 2 }), /over-budget/)
assert.throws(
  () => trialResults({ ...round, agents: { ...round.agents, C: { trials: [pass] } } }),
  /counts/,
)
assert.throws(
  () => trialResults({ ...round, agents: { A: { trials: [{ ...pass, module: null }] } } }),
  /module/,
)
assert.throws(() => trialResults({ contestants: [] }), /model name/)

// Published rows deliberately omit filenames and session identifiers.
const trial = { score: 70, failure: null, elapsed_seconds: 9, cost_usd: null }
assert.equal(trialResults({ ...round, agents: { A: { trials: [trial] } } }).rows[0].median, 70)
