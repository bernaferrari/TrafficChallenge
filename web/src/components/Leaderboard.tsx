import { useEffect, useState } from "react"
import { Bot, Check, ChevronDown, Info } from "lucide-react"
import { planners } from "@/planners"
import { cn } from "@/lib/utils"
import type { Planner, Workload } from "@/model"
import {
  bySuite,
  byModel,
  initialSelection,
  models,
  suites,
  suiteKeys,
  type Results,
} from "@/leaderboard/results"
import { ResultsTable, Sources } from "@/leaderboard/ResultsTable"
import { ModelTrials } from "@/leaderboard/ModelTrials"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "./ui/select"
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "./ui/collapsible"

function ModelPicker({
  results,
  selected,
  choose,
}: {
  results: Results
  selected: Planner
  choose: (id: Planner) => void
}) {
  return (
    <div
      role="group"
      aria-label="Built-in planners"
      className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3"
    >
      {models.map((id) => {
        const { title, icon: Icon, color } = planners[id]
        const { passed, entries } = byModel(results, id)
        const active = selected === id
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => choose(id)}
            style={active ? { borderColor: color + "ae", background: color + "10" } : undefined}
            className="hover:bg-muted relative flex min-w-0 items-center gap-2.5 rounded-xl border bg-[#12151a] px-3 py-3 text-left transition-colors hover:border-white/25 sm:gap-3 sm:p-4"
          >
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg max-[355px]:hidden sm:size-10"
              style={{ color, backgroundColor: color + "17" }}
            >
              <Icon className="size-[19px]" />
            </span>
            <span>
              <span className="block font-semibold tracking-tight max-sm:text-sm">{title}</span>
              <span className="text-muted-foreground block text-xs">
                {passed} of {entries.length} passed
              </span>
            </span>
            {active && (
              <Check
                className="absolute top-2.5 right-2.5 size-4 sm:top-4 sm:right-4"
                style={{ color }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

function Rules({ machine }: { machine: string }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group text-muted-foreground flex min-h-11 items-center gap-2 text-[13px] hover:text-white">
        <Info className="size-4" /> How ranking works{" "}
        <ChevronDown className="size-3.5 group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="max-w-3xl space-y-2 pb-3 text-sm leading-relaxed text-[#bcc5d1]">
        <p>
          Each course counts equally toward the score out of 100. Only entries within budget earn a
          rank. The scaling test compares tick times instead. Lower times are better.
        </p>
        <p>
          At least 95% of ticks must finish in 33.33 ms and 99% in 66.67 ms. Four consecutive late
          ticks, a tick over 250 ms or a wall violation also disqualify a run.
        </p>
        <p>
          These baselines ran on{" "}
          {machine.startsWith("macOS-") && machine.includes("-arm64-")
            ? "Apple silicon (macOS)"
            : machine}
          . They predate the current spacing rules. Armor used a separate judge build. A missing
          suite means the planner was never entered.
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function Leaderboard({ suites: results }: { suites: Results }) {
  const [state, setState] = useState(() => initialSelection("", results))
  useEffect(() => {
    const sync = () => setState(initialSelection(location.search, results))
    sync()
    window.addEventListener("popstate", sync)
    return () => window.removeEventListener("popstate", sync)
  }, [results])
  const { model, suite, view } = state
  function update(next: typeof state) {
    setState(next)
    if (location.protocol === "file:") return
    const url = new URL(location.href)
    for (const param of ["board", "suite", "model"]) url.searchParams.delete(param)
    if (next.view === "ai") url.searchParams.set("board", "ai")
    else url.searchParams.set(next.view, next[next.view])
    url.hash = "leaderboard"
    history.replaceState(null, "", url)
  }
  function compare({ planner, suite }: { planner: Planner; suite: Workload }) {
    update({ model: planner, suite, view: view === "model" ? "suite" : "model" })
    document.getElementById("ranking-title")?.focus({ preventScroll: true })
    document.getElementById("leaderboard")?.scrollIntoView({ block: "start" })
  }
  const data = results[suite] ?? results.reference
  const active = planners[model]
  return (
    <section id="leaderboard" aria-labelledby="ranking-title" className="py-12 lg:py-16">
      <Tabs
        value={view}
        onValueChange={(value) => {
          if (value === "model" || value === "suite" || value === "ai")
            update({ ...state, view: value })
        }}
        className="gap-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="ranking-title" tabIndex={-1} className="section-title outline-none">
            Leaderboard
          </h2>
          <TabsList
            aria-label="Leaderboard view"
            className="max-sm:grid max-sm:w-full max-sm:grid-cols-3"
          >
            <TabsTrigger className="min-h-11 px-2 text-[13px] sm:px-4" value="model">
              By model
            </TabsTrigger>
            <TabsTrigger className="min-h-11 px-2 text-[13px] sm:px-4" value="suite">
              By suite
            </TabsTrigger>
            <TabsTrigger className="min-h-11 gap-1.5 px-2 text-[13px] sm:px-4" value="ai">
              <Bot className="size-4 max-[370px]:hidden" />
              AI trials
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="model">
          <ModelPicker
            results={results}
            selected={model}
            choose={(model) => update({ ...state, model })}
          />
          <p role="status" className="text-muted-foreground my-4 text-sm leading-relaxed">
            <strong className="text-foreground font-medium">{active.title}</strong> ·{" "}
            {active.strategy}
          </p>
          <ResultsTable
            compare={compare}
            entries={byModel(results, model).entries}
            byModel
            label={active.title + " by suite"}
          />
        </TabsContent>
        <TabsContent value="suite">
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
            <div className="w-full shrink-0 md:w-56">
              <Select
                value={suite}
                onValueChange={(id: Workload | null) => {
                  if (id) update({ ...state, suite: id })
                }}
              >
                <SelectTrigger aria-label="Benchmark suite">
                  <SelectValue>{suites[suite].title}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {suiteKeys
                    .filter((id) => results[id])
                    .map((id) => (
                      <SelectItem key={id} value={id} label={suites[id].title}>
                        {suites[id].title}
                        <span className="text-muted-foreground ml-auto text-xs">
                          {results[id]?.courses} courses
                        </span>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div role="status" className="text-sm leading-relaxed">
              <p>{suites[suite].description}</p>
              <p className="text-muted-foreground text-[13px]">
                {data.courses} courses · {data.cases} cases per planner · {data.repeats}{" "}
                {data.repeats === 1 ? "run" : "runs"} per case
              </p>
            </div>
          </div>
          <ResultsTable
            compare={compare}
            entries={bySuite(results, suite)}
            byModel={false}
            label={suites[suite].title + " by planner"}
          />
        </TabsContent>
        <TabsContent value="ai" keepMounted>
          <ModelTrials />
        </TabsContent>
      </Tabs>
      {view !== "ai" && (
        <div
          className={cn(
            "mt-1 flex flex-wrap items-start justify-between gap-x-4",
            view === "model" && "items-baseline",
          )}
        >
          <Rules machine={data.machine} />
          {view === "suite" ? (
            <Sources suite={suite} />
          ) : (
            <span className="text-muted-foreground text-xs">Built-in planners · Archived runs</span>
          )}
        </div>
      )}
    </section>
  )
}
