import { Help } from "@/components/ui/help"
import { useState } from "react"
import { ArrowUpRight, ChevronDown, FileJson, Trophy } from "lucide-react"
import type { Workload, Ranking } from "@/model"
import { planners } from "@/planners"
import { cn } from "@/lib/utils"
import { PlannerDetails } from "@/components/PlannerDetails"
import { suites, type Result } from "./results"

export function Sources({ suite }: { suite: Workload }) {
  return (
    <div className="flex items-center gap-5 text-[13px] font-medium">
      <a
        href={suite + ".json"}
        download
        className="text-muted-foreground inline-flex min-h-11 items-center gap-1.5 hover:text-white"
      >
        <FileJson className="size-4" />
        Raw JSON
      </a>
      <a
        href={suite + ".html"}
        className="hover:text-primary inline-flex min-h-11 items-center gap-1"
      >
        Full report
        <ArrowUpRight className="size-4" />
      </a>
    </div>
  )
}

function Place({ row, scaling }: { row?: Ranking; scaling: boolean }) {
  if (!row) return <span className="text-rose-300">Failed</span>
  if (!row.within_budget) return <span className="text-[#f2b68d]">Over budget</span>
  if (scaling) return <span className="text-emerald-300">Passed</span>
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 align-middle font-medium",
        row.rank === 1 && "text-[#ffce78]",
      )}
    >
      {row.rank === 1 && <Trophy className="size-3.5" aria-hidden />}
      {row.rank ? "#" + row.rank : "Passed"}
    </span>
  )
}

type Compare = (entry: Result) => void
function Row({ entry, byModel, compare }: { entry: Result; byModel: boolean; compare: Compare }) {
  const { suite, planner, row, error } = entry
  const [open, setOpen] = useState(false)
  const { title, color, icon: Icon, strategy } = planners[planner]
  const scaling = suite === "scaling"
  const name = byModel ? suites[suite].title : title
  const rate = row?.ordered ? ((row.settled / row.ordered) * 100).toFixed(1) + "%" : "—"
  const value = row && (scaling && !byModel ? row.worst_p95_ms : row.score)
  const bar = scaling && !byModel && row ? 100 * Math.min(1, row.worst_p95_ms / (1000 / 30)) : value
  return (
    <tbody className="border-t">
      <tr
        className={cn(
          "relative h-14 transition-colors focus-within:bg-white/[.04] hover:bg-white/[.035]",
          open && "bg-white/[.04]",
        )}
      >
        <th scope="row" className="pl-3 text-left font-medium sm:pl-6">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-h-11 items-center gap-3 after:absolute after:inset-0"
          >
            {!byModel && (
              <Icon aria-hidden className="size-[18px] max-[420px]:hidden" style={{ color }} />
            )}
            {name}
          </button>
        </th>
        <td>
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="min-w-[5ch] text-right font-mono text-[13px] sm:text-sm">
              {value?.toFixed(2) ?? "—"}
            </span>
            {row && (
              <div
                aria-hidden
                className="h-1.5 w-full max-w-44 overflow-hidden rounded-full bg-white/[.075] max-[365px]:hidden"
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: bar + "%", backgroundColor: color }}
                />
              </div>
            )}
          </div>
        </td>
        <td className="text-right font-mono text-[#d2d8e1] max-sm:hidden">
          {scaling && !byModel
            ? (row?.scaling
                .filter((p) => p.qualified)
                .at(-1)
                ?.units.toLocaleString("en-US") ?? "—")
            : rate}
        </td>
        <td className="text-right font-mono text-[#d2d8e1] max-lg:hidden">
          {scaling && !byModel
            ? row?.worst_p99_ms.toFixed(2)
            : (row?.control?.stuck_units.toLocaleString("en-US") ?? "—")}
        </td>
        <td className="text-right font-mono text-[#d2d8e1] max-md:hidden">
          {row
            ? (scaling && !byModel ? row.worst_peak_ms : row.worst_p95_ms).toFixed(2) + " ms"
            : "—"}
        </td>
        <td className="text-right text-xs whitespace-nowrap sm:text-sm">
          <Place row={row} scaling={scaling} />
        </td>
        <td className="pr-3 text-right sm:pr-6">
          <ChevronDown
            aria-hidden
            className={cn(
              "text-muted-foreground inline size-4 transition-transform",
              open && "rotate-180",
            )}
          />
        </td>
      </tr>
      {open && (
        <tr className="bg-[#191d23]">
          <td colSpan={7}>
            {row ? (
              <PlannerDetails row={row} strategy={byModel ? suites[suite].description : strategy} />
            ) : (
              <p className="p-5 text-sm text-rose-200">{error}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-5 border-t px-4 sm:px-8">
              <button
                type="button"
                onClick={() => compare(entry)}
                className="text-primary inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium hover:underline"
              >
                {byModel
                  ? "Compare planners on " + suites[suite].title
                  : "All " + title + " results"}
                <ArrowUpRight className="size-4" />
              </button>
              {byModel && <Sources suite={suite} />}
            </div>
          </td>
        </tr>
      )}
    </tbody>
  )
}

export function ResultsTable({
  entries,
  byModel,
  label,
  compare,
}: {
  compare: Compare
  entries: Result[]
  byModel: boolean
  label: string
}) {
  const timing = !byModel && entries[0]?.suite === "scaling"
  return (
    <div className="overflow-clip rounded-xl border bg-[#12151a]">
      <table className="w-full text-[13px] sm:text-sm">
        <caption className="sr-only">{label}. Expand a row for run details.</caption>
        <thead className="text-muted-foreground bg-white/[.035] text-right text-xs [&_th]:h-10 [&_th]:font-medium">
          <tr>
            <th className="w-[32%] pl-3 text-left sm:w-[23%] sm:pl-6">
              {byModel ? "Suite" : "Planner"}
            </th>
            <th className="w-[28%] text-left md:w-[27%]">
              {timing ? (
                "p95 (ms)"
              ) : (
                <>
                  Score<span className="text-muted-foreground/80 hidden sm:inline"> / 100</span>
                </>
              )}
            </th>
            <th className="max-sm:hidden">{timing ? "Max passing" : "Arrivals"}</th>
            <th className="max-lg:hidden">{timing ? "p99 (ms)" : "Stuck"}</th>
            <th className="max-md:hidden">{timing ? "Peak" : "Tick p95"}</th>
            <th>
              <Help
                name={timing ? "Budget" : "Result"}
                help="Only planners within the time and memory limits that avoid wall violations can rank. Expand a row for the exact checks."
              />
            </th>
            <th className="w-9 sm:w-14">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        {entries.map((entry) => (
          <Row
            key={entry.suite + entry.planner}
            entry={entry}
            byModel={byModel}
            compare={compare}
          />
        ))}
      </table>
    </div>
  )
}
