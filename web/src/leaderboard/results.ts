import type { Planner, Ranking, Release, Workload } from "@/model"

export const suites = {
  reference: {
    title: "Standard",
    description: "Move entire formations through bottlenecks, traffic and changing terrain.",
  },
  armor: {
    title: "Armor",
    description:
      "Light, medium and heavy tanks share tight roads. This series uses a separate judge build, eight seeds and two unit orders.",
  },
  orders: {
    title: "Tactics",
    description: "Follow moving posts, split a platoon and regroup after a scatter order.",
  },
  control: {
    title: "Control",
    description: "Handle rapid commands, yield to allies and recover formation after a squeeze.",
  },
  groups: {
    title: "Groups",
    description: "Choose where each unit stops when the whole army gets one rally point.",
  },
  dynamics: {
    title: "Dynamics",
    description: "React to spreading fire, wrecks, new factory units and changing grip.",
  },
  logistics: {
    title: "Logistics",
    description: "Share supply docks, board transports and move through limited-capacity tunnels.",
  },
  scale: {
    title: "Load",
    description:
      "Measure sudden orders, local road closures and the cost of keeping 99,900 units idle.",
  },
  endurance: {
    title: "Endurance",
    description: "Keep shuttles moving for 10 and 30 simulated minutes.",
  },
  scaling: {
    title: "Scaling",
    description: "Compare p95 tick time as the population grows. Lower times are better.",
  },
} satisfies Record<Workload, { title: string; description: string }>
export const suiteKeys = Object.keys(suites) as Workload[]

export const models: Planner[] = ["starter", "hybrid", "flow", "direct"]
export type Results = Release["suites"]
export type Result = { suite: Workload; planner: Planner } & (
  { row: Ranking; error?: never } | { error: string; row?: never }
)

export function bySuite(results: Results, suite: Workload): Result[] {
  const data = results[suite]
  if (!data) return []
  const rows = data.rows.map((row) => ({ suite, planner: row.planner, row }))
  if (suite === "scaling") rows.sort((a, b) => a.row.worst_p95_ms - b.row.worst_p95_ms)
  const failures = models.flatMap((planner) => {
    const error = data.failures[planner]
    return error ? [{ suite, planner, error }] : []
  })
  return [...rows, ...failures]
}

// Count an entry only where it was evaluated, including disqualifications.
// Different course lists and judge builds don't share an overall score.
export function byModel(results: Results, model: Planner) {
  const entries = suiteKeys.flatMap((id) => bySuite(results, id)).filter((e) => e.planner === model)
  return { entries, passed: entries.filter((e) => e.row?.within_budget).length }
}

export function initialSelection(query: string, results: Results) {
  const params = new URLSearchParams(query)
  const model = models.find((name) => name === params.get("model"))
  const suite = suiteKeys.find((key) => key === params.get("suite") && results[key])
  return {
    model: model ?? "starter",
    suite: suite ?? "reference",
    view: params.get("board") === "ai" ? "ai" : suite ? "suite" : "model",
  } as const
}
