import { TooltipProvider } from "./components/ui/tooltip"
import { Download, Play, Timer, Route, Box, Gamepad2, ArrowUp } from "lucide-react"
import type { Release } from "./model"
import { Brand, Header } from "./components/Header"
import { courses } from "./live/courses"
import { Playground } from "./live/Playground"
import { trialResults } from "./leaderboard/trials"
import { Leaderboard } from "./components/Leaderboard"
import { Quickstart } from "./components/Quickstart"
import { Gallery, ReplayDialog, useReplays } from "./components/Replays"
import { ButtonLink } from "./components/ui/button"

function Metrics({ release }: { release: Release }) {
  const population = release.suites.scaling.max_units
  const stats = [
    { icon: Route, value: release.suites.reference.courses, label: "Standard courses" },
    { icon: Box, value: population.toLocaleString("en-US"), label: "Peak unit count" },
    { icon: Gamepad2, value: courses.length, label: "Live courses" },
    { icon: Timer, value: "33.33", unit: "ms", label: "Time per tick" },
  ]
  return (
    <section aria-label="Benchmark specifications" className="border-y bg-[#111419]">
      <dl className="wrap-site grid grid-cols-2 gap-y-5 py-5 md:grid-cols-4 md:py-7">
        {stats.map(({ icon: Icon, value, unit, label }) => (
          <div
            key={label}
            className="flex items-center gap-3 border-white/12 even:border-l even:pl-4 max-[360px]:gap-2 max-[360px]:even:pl-2 md:not-first:border-l md:not-first:pl-4 lg:gap-4 lg:not-first:pl-[4vw] xl:gap-5"
          >
            <Icon
              aria-hidden="true"
              strokeWidth={1.7}
              className="text-primary size-5 shrink-0 lg:size-7"
            />
            <div className="flex flex-col-reverse gap-1">
              <dt className="text-muted-foreground text-xs leading-4 lg:text-sm">{label}</dt>
              <dd className="text-[22px] leading-none font-semibold tracking-[-0.045em] max-[360px]:text-xl lg:text-[28px]">
                {value}
                {unit && (
                  <span className="ml-1.5 text-[.72em] font-medium tracking-tight">{unit}</span>
                )}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function App({ release }: { release: Release }) {
  const { gallery, dialog } = useReplays(release.replays)
  return (
    <TooltipProvider delay={360}>
      <div id="overview">
        <a
          href="#playground"
          className="sr-only z-20 bg-white p-4 text-black focus:not-sr-only focus:absolute"
        >
          Skip to playground
        </a>
        <Header version={release.version} />
        <main>
          <section
            className="relative isolate overflow-hidden bg-[#0b0d10]"
            aria-labelledby="headline"
          >
            <img
              className="hero-art pointer-events-none -z-20 select-none"
              fetchPriority="high"
              src="./intersection.webp"
              width="2160"
              height="1300"
              alt="Illustration of orange tanks and blue vehicles taking crossing routes through a city intersection."
            />
            <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0d1060,transparent_22%,transparent_74%,#0b0d1030)] md:bg-[linear-gradient(90deg,#0b0d10_6%,#0b0d10da_31%,#0b0d1005_63%),linear-gradient(0deg,#0b0d1066,transparent_22%,transparent_75%,#0b0d1033)]" />
            <div className="wrap-site pt-8 pb-[min(64vw,345px)] sm:pt-10 md:py-[clamp(3.6rem,5.2vw,5.7rem)]">
              <div className="text-primary flex items-center gap-3 font-mono text-[11px] font-medium tracking-[.13em] uppercase sm:text-xs">
                <span className="bg-primary h-0.5 w-7" /> RTS pathfinding benchmark
              </div>
              <h1
                id="headline"
                className="font-display mt-4 -ml-[.025em] text-[clamp(2.4rem,14.65vw,5.45rem)] leading-[.95] font-bold tracking-[-.025em] uppercase italic md:text-[clamp(3.6rem,6.65vw,6.65rem)]"
              >
                Move every unit.
                <br />
                <span className="text-primary">Beat the clock.</span>
              </h1>
              <p className="mt-4 max-w-[28em] text-[15px] leading-relaxed tracking-[-.012em] text-[#b8bec8] sm:text-base md:max-w-[min(40vw,28em)] lg:mt-6 lg:text-lg">
                Build a planner that gets tanks, cars, and infantry through traffic as orders
                change. You have 33 milliseconds per tick.
              </p>
              <div className="mt-6 flex items-center gap-3 lg:mt-8">
                <ButtonLink
                  size="lg"
                  className="gap-2.5 font-semibold max-sm:flex-1 max-sm:px-2 sm:text-[15px]"
                  href="#playground"
                >
                  <Play className="size-4" fill="currentColor" />
                  Try live demo
                </ButtonLink>
                <ButtonLink
                  size="lg"
                  variant="outline"
                  className="border-white/20 bg-[#171a1e]/90 font-semibold max-sm:flex-1 max-sm:px-2 sm:text-[15px]"
                  href={release.archive}
                  download
                >
                  <Download className="size-[18px]" />
                  <span>
                    Download<span className="max-sm:hidden"> benchmark</span>
                  </span>
                </ButtonLink>
              </div>
            </div>
          </section>
          <Metrics release={release} />
          <div className="wrap-site divide-y">
            <Playground />
            <Gallery {...gallery} />
            <Leaderboard published={release.models == null ? null : trialResults(release.models)} />
            <Quickstart release={release} />
          </div>
        </main>
        <footer className="border-t pb-[env(safe-area-inset-bottom)]">
          <div className="wrap-site flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-5 sm:py-8">
            <Brand />
            <div className="text-muted-foreground flex gap-5 text-sm max-sm:w-full max-sm:justify-between max-sm:text-[13px] [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">
              <a className="hover:text-white" href="./licenses.txt">
                License & credits
              </a>
              <a className="hover:text-white" href="#overview">
                Back to top <ArrowUp className="ml-1 size-4" />
              </a>
            </div>
          </div>
        </footer>
        <ReplayDialog {...dialog} />
      </div>
    </TooltipProvider>
  )
}
