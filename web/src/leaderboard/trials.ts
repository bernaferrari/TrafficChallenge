// A trial round is one judge, one starter and a fixed number of attempts.
// Only display fields needed for comparison. Never combine separate rounds.
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Expected a results object.")
  return value as Record<string, unknown>
}

function label(value: unknown) {
  if (typeof value !== "string" || !value.trim()) throw new Error("A name or status is missing.")
  return value
}

function number(value: unknown, max = Infinity) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > max)
    throw new Error("Invalid score, cost or duration.")
  return value
}

export function trialResults(input: unknown) {
  const report = record(input)
  if (
    !report.agents ||
    (report.group_by != null && report.group_by !== "agent" && report.group_by !== "model")
  )
    throw new Error("Choose the JSON report from scripts/trials.py.")
  const starter = number(report.starter_score, 100)
  const seconds = number(report.budget_seconds)
  const cap = report.budget_usd == null ? null : number(report.budget_usd)
  const entries = Object.entries(record(report.agents))
  if (!entries.length || seconds === 0) throw new Error("No timed attempts found.")
  const rows = entries
    .map(([name, value]) => {
      const { trials } = record(value)
      if (!Array.isArray(trials) || !trials.length)
        throw new Error("Each entry needs at least one attempt.")
      const attempts = trials.map((value) => {
        const item = record(value)
        const failure = item.failure === null ? null : label(item.failure)
        const time = number(item.elapsed_seconds)
        const cost = item.cost_usd == null ? null : number(item.cost_usd)
        if (cap !== null && cost === null) throw new Error("A capped attempt is missing its cost.")
        if (!failure && (time > seconds || (cap !== null && cost !== null && cost > cap)))
          throw new Error("An over-budget attempt has no failure status.")
        const module = item.module === null ? null : label(item.module)
        if (!module && !failure) throw new Error("A successful attempt is missing its module.")
        return {
          score: failure ? 0 : number(item.score, 100),
          time,
          cost,
          failure,
          module,
        }
      })
      const scores = attempts.map((a) => a.score).sort((a, b) => a - b)
      const middle = Math.floor(scores.length / 2)
      const median = (scores[middle] + scores[scores.length - 1 - middle]) / 2
      return {
        name: label(name),
        attempts,
        median,
        gain: median - starter,
        best: scores[scores.length - 1],
        failed: attempts.filter((a) => a.failure).length,
      }
    })
    .sort((a, b) => b.median - a.median || a.name.localeCompare(b.name, "en"))
  const count = rows[0].attempts.length
  if (rows.some((row) => row.attempts.length !== count))
    throw new Error("Attempt counts must match across entries.")
  let rank = 1
  const ranked = rows.map((row, index) => {
    if (index && row.median !== rows[index - 1].median) rank = index + 1
    return { ...row, rank }
  })
  return {
    rows: ranked,
    count,
    starter,
    seconds,
    cap,
    evaluation: label(report.evaluation),
    identity: report.group_by === "model" ? "Model" : "Agent",
  }
}
