import { Pause, Play, RotateCcw, CircleCheck, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { useState } from "react"
import { Tooltip } from "@/components/ui/tooltip"
import { MapZoom } from "./MapToolbar"
import { SpeedSelect } from "./Selectors"
import { cn } from "@/lib/utils"

export type Stats = {
  target?: number
  canUndo: boolean
  reversed: number
  tick: number
  end: number
  fps?: number
  hz: number
  settled: number
  settledAt: number
  stuck: number
  waiting: ReadonlySet<number>
  arrivals: ReadonlyMap<number, number>
}
export type Preferences = { speed: number; playing: boolean | null }

function clock(ticks: number, hz: number) {
  const tenths = Math.floor((10 * ticks) / hz)
  return (
    Math.floor(tenths / 600) +
    ":" +
    String(Math.floor(tenths / 10) % 60).padStart(2, "0") +
    "." +
    (tenths % 10)
  )
}

export function Playback({
  stats,
  total,
  paired,
  playing,
  toggle,
  restart,
  speed,
  changeSpeed,
  zoom,
  magnify,
  seek,
}: {
  stats: Stats | null
  total: number
  paired: boolean
  playing: boolean
  toggle: () => void
  restart: () => void
  speed: number
  zoom: number
  magnify: (level: number) => void
  seek: (tick: number) => void
  changeSpeed: (rate: number) => void
}) {
  const [hover, setHover] = useState<number | null>(null)
  const tick = stats?.target ?? stats?.tick ?? 0
  const end = stats?.end ?? 1
  const time = (value: number) => clock(value, stats?.hz ?? 30)
  const finished = stats && tick === end
  const action = finished ? "Run again" : playing ? "Pause" : "Play"
  return (
    <div className="bg-[#101318] pb-3">
      <div className="flex items-center gap-3 border-t px-4 font-mono text-xs">
        <span>{time(tick)}</span>
        <div
          className="relative min-w-0 flex-1"
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse" || !stats) return
            const rect = e.currentTarget.getBoundingClientRect()
            setHover(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)))
          }}
          onPointerLeave={() => setHover(null)}
        >
          <Slider
            className={playing && !finished ? "timeline-playing" : undefined}
            label="Simulation time"
            format={time}
            disabled={!stats}
            min={0}
            max={end}
            value={tick}
            step={1}
            largeStep={stats?.hz ?? 30}
            onValueChange={seek}
          />
          {hover !== null && (
            <span
              aria-hidden
              className="bg-popover pointer-events-none absolute bottom-[calc(100%-3px)] -translate-x-1/2 rounded-md border px-2 py-1 shadow-md"
              style={{ left: hover * 100 + "%" }}
            >
              {time(Math.round(end * hover))}
            </span>
          )}
        </div>
        <span className="text-muted-foreground">{time(end)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-y-3 px-4 sm:gap-x-1">
        <Tooltip content={action + " · Space on map"}>
          <Button
            disabled={!stats || stats.target !== undefined}
            onClick={toggle}
            aria-label={action}
            size="icon-lg"
            className="rounded-full bg-[#ff804b] [&_svg]:size-[18px]"
          >
            {playing && !finished ? (
              <Pause fill="currentColor" />
            ) : finished ? (
              <RotateCcw />
            ) : (
              <Play className="translate-x-px" fill="currentColor" />
            )}
          </Button>
        </Tooltip>
        {!finished && (
          <Tooltip content="Restart with the original orders">
            <Button variant="ghost" size="icon-lg" aria-label="Restart" onClick={restart}>
              <RotateCcw className="size-[18px]" />
            </Button>
          </Tooltip>
        )}
        <SpeedSelect value={speed} disabled={!stats} onChange={changeSpeed} />
        <MapZoom zoom={zoom} magnify={magnify} disabled={!stats} />
        <div
          className={cn(
            "flex items-center gap-4 text-xs tabular-nums sm:ml-auto sm:pl-3",
            paired ? "max-sm:hidden" : "max-sm:w-full max-sm:justify-between",
          )}
        >
          <span
            title="Frames drawn per second"
            className="text-muted-foreground w-[7ch] text-right font-mono text-[11px] max-sm:order-1"
          >
            {playing && !finished && stats?.fps ? stats.fps + " fps" : ""}
          </span>
          {!paired && (
            <>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <CircleCheck className="size-4" />
                {stats ? stats.settled + "/" + total : "—"}
                <span className="font-sans">settled</span>
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5",
                  stats?.stuck ? "text-[#ff818a]" : "text-muted-foreground",
                )}
              >
                <TriangleAlert className="size-4" />
                {stats?.stuck ?? "—"}
                <span className="font-sans">stuck</span>
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
