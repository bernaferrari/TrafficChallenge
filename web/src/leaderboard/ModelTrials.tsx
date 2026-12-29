import { useRef, useState } from "react"
import { ArrowUpRight, ChevronDown, FileJson, FolderOpen, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible"
import { trialResults } from "./trials"

type Round = ReturnType<typeof trialResults>
function gainText(n: number) {
  return (n > 0 ? "+" : "") + n.toFixed(2)
}
function TrialBoard({ round }: { round: Round }) {
  return (
    <>
      <div className="text-muted-foreground mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span>
          Starter <b className="text-foreground">{round.starter.toFixed(2)}</b>
        </span>
        <span>
          {round.count} {round.count === 1 ? "attempt" : "attempts"} per{" "}
          {round.identity.toLowerCase()}
        </span>
        <span>
          {round.seconds.toLocaleString("en-US")} s limit{" "}
          {round.cap !== null && " · $" + round.cap.toFixed(2) + " cap"}
        </span>
      </div>
      <div className="overflow-clip rounded-xl border bg-[#12151a]">
        <div className="text-muted-foreground grid grid-cols-[1fr_4rem_4rem_1rem] gap-2 bg-white/[.035] px-3 py-3 text-right text-xs sm:grid-cols-[1fr_6rem_6rem_6rem_6rem_1rem] sm:gap-4 sm:px-6">
          <span className="text-left">{round.identity}</span>
          <span>Median</span>
          <span>Gain</span>
          <span className="max-sm:hidden">Best</span>
          <span className="max-sm:hidden">Failed</span>
        </div>
        {round.rows.map((row) => (
          <Collapsible key={row.name} className="border-t">
            <CollapsibleTrigger className="group grid min-h-16 w-full grid-cols-[1fr_4rem_4rem_1rem] items-center gap-2 px-3 py-3 text-right font-mono text-[13px] hover:bg-white/5 sm:grid-cols-[1fr_6rem_6rem_6rem_6rem_1rem] sm:gap-4 sm:px-6 sm:text-sm">
              <span className="flex min-w-0 items-center gap-3 text-left">
                <span className="text-muted-foreground text-xs">#{row.rank}</span>
                <span className="min-w-0 flex-1 font-sans font-semibold wrap-anywhere">
                  {row.name}
                </span>
                <span className="hidden h-1.5 w-36 rounded-full bg-white/10 md:block">
                  <span
                    className="bg-primary block h-full rounded-full"
                    style={{ width: row.median + "%" }}
                  />
                </span>
              </span>
              <span>{row.median.toFixed(2)}</span>
              <span className={row.gain >= 0 ? "text-emerald-300" : "text-rose-300"}>
                {gainText(row.gain)}
              </span>
              <span className="max-sm:hidden">{row.best.toFixed(2)}</span>
              <span className="max-sm:hidden">
                {row.failed}/{round.count}
              </span>
              <ChevronDown className="text-muted-foreground size-4 group-data-panel-open:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 border-t bg-white/[.03] px-3 py-4 text-[13px] sm:px-6">
              {row.attempts.map((attempt, i) => (
                <div
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
                  key={i}
                >
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {i + 1}. {attempt.module ?? "Missing submission"}
                  </span>
                  <span className="font-mono">{attempt.score.toFixed(2)}</span>
                  <span className="text-muted-foreground">
                    {attempt.time.toFixed(1)} s{" "}
                    {attempt.cost !== null && " · $" + attempt.cost.toFixed(2)}
                  </span>
                  <span className={attempt.failure ? "text-rose-300" : "text-emerald-300"}>
                    {attempt.failure ?? "Passed"}
                  </span>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>
      <p className="text-muted-foreground mt-3 text-[13px]">
        Ranked by median gain over Starter. Failed attempts score zero. Labels and results come from
        the local report.
      </p>
    </>
  )
}

export function ModelTrials() {
  const file = useRef<HTMLInputElement>(null)
  const [round, setRound] = useState<Round>()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function load(input: File) {
    setError("")
    setBusy(true)
    try {
      if (input.size > 8 * 1024 * 1024)
        throw new Error("Choose a trial summary smaller than 8 MiB.")
      setRound(trialResults(JSON.parse(await input.text())))
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : "Choose a valid JSON report from scripts/trials.py.",
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <input
        hidden
        type="file"
        accept=".json,application/json"
        ref={file}
        onChange={(e) => {
          const next = e.currentTarget.files?.[0]
          e.currentTarget.value = ""
          if (next) void load(next)
        }}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">{round ? round.evaluation : "Compare AI models"}</h3>
          <p className="text-muted-foreground mt-1 text-sm">
            {round
              ? "Local trial report"
              : "Open an agents.json report to compare models on the same tasks and budget."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => file.current?.click()} disabled={busy}>
            <FolderOpen />
            {busy ? "Reading…" : round ? "Change report" : "Open results"}
          </Button>
          {round && (
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Clear local results"
              disabled={busy}
              onClick={() => {
                setRound(undefined)
                setError("")
              }}
            >
              <X />
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-300">
          {error}
        </p>
      )}
      {round ? (
        <TrialBoard round={round} />
      ) : (
        <div className="rounded-xl border bg-[#12151a] p-5 sm:p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <FileJson className="text-primary size-4" />
            Create a model report
          </p>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Record the exact model version in each attempt’s <code>model</code> field. Give every
            model the same number of attempts.
          </p>
          <pre className="bg-background mt-4 rounded-lg border p-4 font-mono text-[13px] wrap-anywhere whitespace-pre-wrap">
            python3 scripts/trials.py runs/round.json ledger.json --out runs/agents.json
          </pre>
          <div className="text-muted-foreground mt-3 flex flex-wrap items-center justify-between gap-x-4 text-[13px]">
            <span>
              Your file stays in this tab. No model-labeled trials have been published yet.
            </span>
            <a
              className="text-primary inline-flex min-h-11 items-center gap-1 font-medium hover:underline"
              href="./PROTOCOL.md#coding-agent-track"
            >
              Trial format <ArrowUpRight className="size-4" />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
