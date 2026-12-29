import { useRef, useState } from "react"
import { ChevronDown, FolderOpen, X, BookOpen, ArrowDownToLine } from "lucide-react"
import { trialResults, type Round } from "@/leaderboard/trials"
import { Button } from "./ui/button"

function Scores({ round }: { round: Round }) {
  const [expanded, setExpanded] = useState<string>()
  return (
    <>
      <p className="text-muted-foreground mb-4 text-sm leading-relaxed">
        {round.count} {round.count === 1 ? "attempt" : "attempts"} per model ·{" "}
        {round.seconds.toLocaleString("en-US")} seconds each
        {round.cap !== null && " · $" + round.cap.toFixed(2) + " limit"} · Failed attempts score
        zero
      </p>
      <div className="overflow-clip rounded-xl border bg-[#12151a]">
        <table className="w-full table-fixed text-right text-sm">
          <caption className="sr-only">
            LLM results sorted by median score, highest first. Select a model to inspect its
            attempts.
          </caption>
          <thead className="text-muted-foreground bg-white/[.035] text-xs [&_th]:h-11 [&_th]:font-medium">
            <tr>
              <th className="w-[42%] pl-3 text-left sm:w-[33%] sm:pl-6">Model</th>
              <th className="sm:w-[39%]">
                Score <span className="hidden sm:inline">/ 100</span>
              </th>
              <th>Failed</th>
              <th className="w-9 sm:w-14">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          {round.rows.map((row) => {
            const open = expanded === row.name
            return (
              <tbody key={row.name} className="border-t">
                <tr className="relative h-16 transition-colors focus-within:bg-white/[.04] hover:bg-white/[.04]">
                  <th scope="row" className="pl-3 text-left sm:pl-6">
                    <button
                      type="button"
                      className="min-h-11 max-w-full py-2 text-left font-semibold wrap-anywhere after:absolute after:inset-0"
                      aria-expanded={open}
                      onClick={() => setExpanded(open ? undefined : row.name)}
                    >
                      {row.name}
                    </button>
                  </th>
                  <td>
                    <div className="flex items-center justify-end gap-4 font-mono">
                      <span
                        aria-hidden
                        className="hidden h-1.5 max-w-64 flex-1 overflow-hidden rounded-full bg-white/10 sm:block"
                      >
                        <span
                          className="bg-primary block h-full rounded-full"
                          style={{ width: row.median + "%" }}
                        />
                      </span>
                      <span className="sm:min-w-[6ch]">{row.median.toFixed(2)}</span>
                    </div>
                  </td>
                  <td
                    className={
                      row.failed ? "font-mono text-rose-300" : "text-muted-foreground font-mono"
                    }
                  >
                    {row.failed}/{round.count}
                  </td>
                  <td className="pr-3 sm:pr-6">
                    <ChevronDown
                      className={
                        "text-muted-foreground inline size-4 transition-transform " +
                        (open ? "rotate-180" : "")
                      }
                    />
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={4} className="bg-white/[.03] px-3 py-3 text-left sm:px-6">
                      <ol className="divide-y">
                        {row.attempts.map((attempt, i) => (
                          <li
                            key={i}
                            className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-2 text-[13px]"
                          >
                            <span className="mr-auto">Attempt {i + 1}</span>
                            <span className="font-mono">{attempt.score.toFixed(2)} pts</span>
                            <span className="text-muted-foreground">
                              {attempt.time.toFixed(1)} s{" "}
                              {attempt.cost !== null && " · $" + attempt.cost.toFixed(2)}
                            </span>
                            <span
                              className={
                                attempt.failure ? "wrap-anywhere text-rose-300" : "text-emerald-300"
                              }
                            >
                              {attempt.failure ?? "Passed"}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </td>
                  </tr>
                )}
              </tbody>
            )
          })}
        </table>
      </div>
    </>
  )
}

export function Leaderboard({ published }: { published: Round | null }) {
  const file = useRef<HTMLInputElement>(null)
  const [local, setLocal] = useState<Round>()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const round = local ?? published
  async function load(input: File) {
    setError("")
    setBusy(true)
    try {
      if (input.size > 8 * 1024 * 1024) throw new Error("Choose a trial report smaller than 8 MiB.")
      setLocal(trialResults(JSON.parse(await input.text())))
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : "Choose a JSON report from scripts/trials.py.",
      )
    } finally {
      setBusy(false)
    }
  }
  const picker = (
    <div className="flex shrink-0 items-center gap-2">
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
      <Button variant="outline" onClick={() => file.current?.click()} disabled={busy}>
        <FolderOpen />
        {busy ? "Reading…" : local ? "Change report" : "Open local report"}
      </Button>
      {local && (
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label="Clear local results"
          disabled={busy}
          onClick={() => {
            setLocal(undefined)
            setError("")
          }}
        >
          <X />
        </Button>
      )}
    </div>
  )
  return (
    <section id="leaderboard" aria-labelledby="ranking-title" className="site-section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ranking-title" className="section-title">
          LLM leaderboard
        </h2>
        {round && picker}
      </div>
      <p className="section-note mb-5">
        Each model writes a planner. We compare the median score across attempts, out of 100.
      </p>
      {round ? (
        <>
          <p className="mb-1 font-medium">
            {local ? "Local report" : "Published round"} · {round.evaluation}
          </p>
          <Scores round={round} />
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-xl border bg-[#12151a] p-4 sm:p-5">
          <div>
            <p className="text-[15px] font-medium">No model scores published yet</p>
            <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
              View your own results here. The file stays in this tab.
            </p>
          </div>
          {picker}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-300">
          {error}
        </p>
      )}
      <details className="group mt-2 text-sm">
        <summary className="text-muted-foreground inline-flex min-h-11 cursor-pointer list-none items-center gap-2 hover:text-white">
          <BookOpen className="size-4" /> How to run a model trial
          <ChevronDown className="size-4 group-open:rotate-180" />
        </summary>
        <ol className="text-muted-foreground grid max-w-2xl list-decimal gap-2 pl-5 leading-relaxed marker:text-white">
          <li>Give each model the same starter, time budget and number of attempts.</li>
          <li>
            Judge all submissions together. Record each model version and every attempt, including
            failures, in the trial ledger.
          </li>
          <li>
            Run <code className="text-foreground">scripts/trials.py</code> with the judge report and
            ledger, then open the resulting JSON here.
          </li>
        </ol>
        <a
          download
          href="./PROTOCOL.md"
          className="mt-1 inline-flex min-h-11 items-center gap-2 hover:underline"
        >
          <ArrowDownToLine className="size-4" /> Download trial protocol
        </a>
      </details>
    </section>
  )
}
