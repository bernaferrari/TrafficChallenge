import { ArrowDownToLine, Check, ChevronDown, Copy, Download, Terminal } from "lucide-react"
import { Fragment, useEffect, useRef, useState } from "react"
import type { Release, Workload } from "@/model"
import { Button, ButtonLink } from "./ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./ui/collapsible"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"

const reports: Record<Workload, string> = {
  reference: "Standard",
  armor: "Armor",
  orders: "Tactics",
  control: "Control",
  groups: "Groups",
  dynamics: "Dynamics",
  logistics: "Logistics",
  scale: "Load",
  endurance: "Endurance",
  scaling: "Scaling",
}

const commands = [
  {
    id: "run",
    name: "Run locally",
    title: "Single gate",
    body: `mkdir -p runs
cargo run --release --locked -- gate --replay runs/gate.replay.html`,
    help: (
      <>
        Open <code>runs/gate.replay.html</code> in your browser. Select a unit to trace its route
        through the gate.
      </>
    ),
  },
  {
    id: "judge",
    name: "Judge",
    title: "Quick suite",
    body: `rustup target add wasm32-unknown-unknown
python3 scripts/bench.py build runs/starter.wasm
python3 scripts/bench.py judge runs/starter.wasm --suite quick`,
    help: (
      <>
        Open <code>runs/results.html</code> to see scores and timing for six courses. Edit{" "}
        <code>src/solver.rs</code>, then repeat the build and judge commands.
      </>
    ),
  },
  {
    id: "blind",
    name: "Blind contest",
    title: "Contest setup",
    body: `python3 scripts/bench.py split --blind ../agent-a ../agent-b
python3 scripts/bench.py pack ../private.json --layouts 8 --orders 2`,
    help: (
      <>
        Use fresh paths. Give each contestant one isolated copy of <code>agent-a</code> or{" "}
        <code>agent-b</code>. Keep <code>private.json</code> with the judge. The README explains how
        to score submissions.
      </>
    ),
  },
]

function CopyButton({ text, target, label }: { text: string; target: string; label: string }) {
  const [state, setState] = useState("Copy")
  useEffect(() => {
    if (state === "Copy") return
    const timer = setTimeout(() => setState("Copy"), 2400)
    return () => clearTimeout(timer)
  }, [state])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState("Copied")
    } catch {
      const code = document.getElementById(target)
      if (code) window.getSelection()?.selectAllChildren(code)
      setState("Copy manually")
    }
  }
  return (
    <Button
      variant="ghost"
      onClick={copy}
      aria-label={label}
      className="text-muted-foreground gap-1.5 px-2.5 text-xs"
    >
      {state === "Copied" ? <Check /> : <Copy />}
      <span aria-live="polite">{state}</span>
    </Button>
  )
}

export function Quickstart({ release }: { release: Release }) {
  const reportsPanel = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    function showReports() {
      const panel = reportsPanel.current
      if (panel && location.hash === "#" + panel.id) panel.open = true
    }
    showReports()
    window.addEventListener("hashchange", showReports)
    return () => window.removeEventListener("hashchange", showReports)
  }, [])

  return (
    <section
      id="quickstart"
      aria-labelledby="quickstart-title"
      className="site-section grid grid-cols-1 items-start gap-6 lg:grid-cols-[.8fr_1.2fr] lg:gap-x-16 lg:gap-y-8"
    >
      <div className="min-w-0">
        <h2 id="quickstart-title" className="section-title">
          Quickstart
        </h2>
        <p className="section-note">
          Run the benchmark locally with stable Rust, Python 3.10 or later, and Git.
        </p>
        <Collapsible className="mt-4 text-sm">
          <div className="flex flex-wrap items-center gap-x-4">
            <ButtonLink className="font-semibold" download href={release.archive}>
              <Download /> Download v{release.version}
            </ButtonLink>
            <CollapsibleTrigger className="text-muted-foreground group flex min-h-11 items-center gap-1.5 text-[13px] hover:text-white">
              Checksum
              <ChevronDown className="size-4 transition-transform group-data-panel-open:rotate-180" />
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="bg-muted mt-3 rounded-lg border px-4 pt-3 pb-1 text-xs">
            Compare the ZIP’s SHA-256 hash with this value.
            <code id="archive-digest" className="text-foreground mt-2 block break-all select-all">
              {release.digest}
            </code>
            <div className="mt-1 -ml-2.5">
              <CopyButton text={release.digest} target="archive-digest" label="Copy checksum" />
            </div>
          </CollapsibleContent>
        </Collapsible>
        <p className="section-note mt-4">
          Extract the ZIP and open a terminal in{" "}
          <code className="text-foreground text-[13px]">TrafficChallenge</code>. Choose a task and
          run its commands. The first build downloads dependencies.
        </p>
      </div>
      <Tabs defaultValue={commands[0].id} className="min-w-0 gap-0">
        <TabsList
          aria-label="Quickstart commands"
          className="grid w-full grid-cols-[1fr_.7fr_1.1fr]"
        >
          {commands.map((item) => (
            <TabsTrigger
              key={item.id}
              className="px-1 text-[13px] max-[350px]:text-xs sm:text-sm"
              value={item.id}
            >
              {item.name}
            </TabsTrigger>
          ))}
        </TabsList>
        {commands.map((item) => (
          <TabsContent className="mt-4" key={item.id} value={item.id}>
            <div className="overflow-hidden rounded-xl border bg-[#12151a]">
              <div className="flex flex-wrap items-center justify-between gap-x-1 border-b py-1 pr-1 pl-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Terminal className="size-4" />
                  {item.title}
                </div>
                <CopyButton
                  text={item.body}
                  target={item.id + "-code"}
                  label={"Copy " + item.title.toLowerCase() + " commands"}
                />
              </div>
              <pre className="overflow-auto p-4 font-mono text-xs leading-6 text-[#e5e7eb] sm:min-h-28 sm:p-5 sm:text-[13px]">
                <code id={item.id + "-code"}>
                  {item.body.split("\n").map((line, i) => (
                    <span
                      className="before:text-primary block pl-4 -indent-4 break-words whitespace-pre-wrap before:content-['$_']"
                      key={i}
                    >
                      {line.split(" ").map((word, j) => (
                        <Fragment key={j}>
                          {j > 0 && " "}
                          <span className="whitespace-nowrap">{word}</span>
                        </Fragment>
                      ))}
                    </span>
                  ))}
                </code>
              </pre>
            </div>
            <p className="text-muted-foreground [&_code]:text-foreground mt-4 text-sm leading-relaxed wrap-anywhere [&_code]:text-[13px]">
              {item.help}
            </p>
          </TabsContent>
        ))}
        <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-6 text-sm">
          <a
            download
            href="README.md"
            className="inline-flex min-h-11 items-center gap-1.5 hover:text-white"
          >
            <ArrowDownToLine className="size-4" /> README
          </a>
          <a
            download
            href="PROTOCOL.md"
            className="inline-flex min-h-11 items-center gap-1.5 hover:text-white"
          >
            <ArrowDownToLine className="size-4" /> Scoring protocol
          </a>
        </div>
      </Tabs>
      <details
        ref={reportsPanel}
        id="planner-reports"
        className="group border-t pt-2 lg:col-span-2"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium">
          Archived planner reports <ChevronDown className="size-4 group-open:rotate-180" />
        </summary>
        <p className="text-muted-foreground mb-3 text-[13px]">
          These runs compare the built-in algorithms under earlier vehicle spacing rules.
        </p>
        <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(reports) as Workload[])
            .filter((id) => release.suites[id])
            .map((id) => (
              <div key={id} className="flex items-center justify-between border-t text-sm">
                <a
                  className="inline-flex min-h-11 grow items-center hover:underline"
                  href={id + ".html"}
                >
                  {reports[id]}
                </a>
                <a
                  className="text-muted-foreground inline-flex min-h-11 items-center gap-1.5 text-xs hover:text-white"
                  aria-label={"Download " + reports[id] + " JSON"}
                  href={id + ".json"}
                  download
                >
                  <ArrowDownToLine className="size-3.5" />
                  JSON
                </a>
              </div>
            ))}
        </div>
      </details>
    </section>
  )
}
