import assert from "node:assert/strict"
import { byModel, bySuite, initialSelection, type Results } from "./results"
import { trialResults } from "./trials"

const example = {
  reference: {
    rows: [{ planner: "starter", within_budget: true }],
    failures: { hybrid: "Memory limit" },
  },
  armor: { rows: [{ planner: "hybrid", within_budget: false }], failures: {} },
} as unknown as Results
assert.equal(initialSelection("", example).view, "model")
assert.equal(initialSelection("?model=hybrid", example).model, "hybrid")
assert.equal(initialSelection("?board=ai", example).view, "ai")
assert.equal(initialSelection("?suite=armor", example).view, "suite")
assert.equal(initialSelection("?suite=unknown", example).suite, "reference")
assert.equal(bySuite(example, "reference")[1].error, "Memory limit")
assert.equal(byModel(example, "starter").passed, 1)
assert.equal(byModel(example, "starter").entries.length, 1)
assert.equal(byModel(example, "hybrid").entries.length, 2)
assert.equal(byModel(example, "hybrid").passed, 0)
assert.deepEqual(byModel(example, "direct").entries, [])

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
  parsed.rows.map((r) => [r.name, r.rank, r.median, r.gain, r.failed]),
  [
    ["A", 1, 40, -15, 1],
    ["B", 1, 40, -15, 1],
    ["C", 3, 0, -55, 2],
  ],
)
assert.equal(trialResults({ ...round, group_by: undefined }).identity, "Agent")
assert.throws(() => trialResults({ ...round, budget_seconds: 2 }), /over-budget/)
assert.throws(
  () => trialResults({ ...round, agents: { ...round.agents, C: { trials: [pass] } } }),
  /counts/,
)
assert.throws(
  () => trialResults({ ...round, agents: { A: { trials: [{ ...pass, module: null }] } } }),
  /module/,
)
assert.throws(() => trialResults({ contestants: [] }), /trials.py/)
