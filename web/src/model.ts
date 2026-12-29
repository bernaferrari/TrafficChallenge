export type Workload =
  | "armor"
  | "reference"
  | "orders"
  | "control"
  | "groups"
  | "dynamics"
  | "logistics"
  | "scale"
  | "endurance"
  | "scaling"
export type Planner = "hybrid" | "starter" | "flow" | "direct"

interface Suite {
  courses: number
  cases: number
  max_units: number
}

export type ArmorCourse = "mixed-armor" | "passing" | "backout" | "regroup" | "right-of-way"
export interface Replay {
  course: string
  planner: Planner
  settled: number
  name:
    | `${ArmorCourse}-${Planner}`
    | "intersection"
    | "hybrid"
    | "starter"
    | "airdrop"
    | "crossfire"
    | "screen"
    | "scatter"
    | "artillery"
    | "transport"
  count: number
  seconds: number
  width: number
  height: number
  walls: string
  danger: string
  pickup: [number, number, number] | null
  facility: {
    entry: [number, number]
    exit: [number, number]
    radius: number
  } | null
  tracks: {
    kind: string
    group: number
    points: string
    x: number
    y: number
    angle: number
    width: number
    height: number
  }[]
}
export interface Release {
  version: string
  models: unknown
  archive: string
  digest: string
  suites: Record<Exclude<Workload, "armor">, Suite> & { armor?: Suite }
  replays: Replay[]
}
