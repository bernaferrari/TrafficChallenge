import { useState, useEffect } from "react"
import { colors } from "./units"
import { Flag, ArrowRight, CircleDot, CircleAlert, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MapToolbar } from "./MapToolbar"
import { cn } from "@/lib/utils"
import { courses } from "./courses"
import { policies } from "./Selectors"
import { MapCanvas } from "./MapCanvas"
import { Squads } from "./Squads"
import { Playback, type Preferences } from "./Playback"
import { useRace } from "./useRace"

type Props = {
  course: number
  planner: number
  rival: number | null
  expanded: boolean
  markEdited: (edited: boolean) => void
  restart: () => void
  next: () => void
  preferences: Preferences
  update: (prefs: Preferences) => void
}
export function Match({
  course,
  planner,
  rival,
  expanded,
  restart,
  markEdited,
  next,
  preferences,
  update,
}: Props) {
  const { maps, game, groups, results, failed, playing, setPlaying } = useRace(
    course,
    planner,
    rival,
    preferences,
  )
  const [group, setGroup] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [notice, setNotice] = useState("")
  const [stats, other] = results
  const finished = !!stats && stats.tick === stats.end
  const paired = rival !== null
  const total = courses[course].count
  const policy = policies[planner]
  useEffect(() => {
    if (!notice) return
    const hide = setTimeout(() => setNotice(""), 2700)
    return () => clearTimeout(hide)
  }, [notice])
  function toggle() {
    if (!stats || stats.target !== undefined) return
    if (finished) {
      update({ ...preferences, playing: true })
      restart()
      return
    }
    setNotice("")
    game.current?.play(!playing)
    setPlaying(!playing)
    update({ ...preferences, playing: !playing })
  }
  function select(id: number) {
    if (!groups.some((g) => g.id === id)) return
    setGroup(id)
    game.current?.select(id)
    setNotice("")
  }
  function undo() {
    const edited = game.current?.undo()
    if (edited === undefined) return
    markEdited(edited)
    setPlaying(false)
    update({ ...preferences, playing: false })
    setNotice("Command undone · Paused before the change")
  }
  function feedback(ok: boolean | undefined) {
    if (ok === undefined) return
    if (ok) markEdited(true)
    setNotice(
      ok
        ? "Squad " + (group + 1) + (playing ? " · Order sent" : " · Press Play to move")
        : "Squad " + (group + 1) + " needs more room. Try open ground.",
    )
  }
  function magnify(value: number) {
    if (!game.current) return
    const z = Math.min(4, Math.max(1, value))
    game.current.zoom(z)
    setZoom(z)
  }
  function result() {
    if (!paired)
      return stats.settled === total
        ? "All units settled in " + (stats.settledAt / stats.hz).toFixed(2) + " s"
        : stats.settled + " of " + total + " settled · " + stats.stuck + " stuck"
    const diff = stats.settled - other.settled
    if (stats.settledAt && other.settledAt && stats.settledAt !== other.settledAt) {
      const delta = other.settledAt - stats.settledAt
      return (
        policies[delta > 0 ? planner : rival].title +
        " settled all " +
        total +
        " units " +
        (Math.abs(delta) / stats.hz).toFixed(2) +
        " s earlier"
      )
    }
    if (!diff) return "Tie · " + stats.settled + " settled each"
    return (
      policies[diff > 0 ? planner : rival].title +
      " settled " +
      Math.abs(diff) +
      " more " +
      (Math.abs(diff) === 1 ? "unit" : "units")
    )
  }
  return (
    <div
      className={cn(
        "grid overflow-clip border-y bg-[#101318] max-sm:-mx-4 sm:rounded-2xl sm:border",
        !paired && "lg:grid-cols-[1fr_282px]",
      )}
    >
      <div className="flex min-w-0 flex-col">
        <MapToolbar
          stats={stats}
          paired={paired}
          squad={groups.find((g) => g.id === group)}
          zoom={zoom}
          undo={undo}
          notice={notice}
        />
        <div
          ref={maps}
          aria-busy={stats?.target !== undefined}
          className={cn(
            "relative grid flex-1 bg-[#10151b] bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,#ffffff05_6px,#ffffff05_7px)]",
            paired && "divide-y md:grid-cols-2 md:divide-x md:divide-y-0",
          )}
        >
          {(paired ? [planner, rival] : [planner]).map((id, i) => {
            const { title, color, icon: Icon } = policies[id]
            const info = results[i]
            return (
              <div key={id} className="grid min-w-0 content-center">
                {paired && (
                  <div className="flex items-center gap-3 border-b bg-[#191e25] px-3 py-2 text-xs sm:text-sm">
                    <span className="mr-auto flex items-center gap-2 font-semibold">
                      <Icon className="size-4" style={{ color }} />
                      {title}
                    </span>
                    <span className="text-emerald-300">
                      {info?.settled ?? 0}/{total} settled
                    </span>
                    <span className={info?.stuck ? "text-[#ff818a]" : "text-muted-foreground"}>
                      {info?.settledAt
                        ? (info.settledAt / info.hz).toFixed(2) + " s"
                        : (info?.stuck ?? 0) + " stuck"}
                    </span>
                  </div>
                )}
                <MapCanvas
                  name={title}
                  paired={paired}
                  expanded={expanded}
                  square={courses[course].id === "intersection"}
                  zoom={zoom}
                  setZoom={magnify}
                  toggle={toggle}
                  hover={(x, y, dragging) => game.current?.hover(x, y, dragging)}
                  pick={(x, y, touch) => game.current?.pick(x, y, touch)}
                  select={select}
                  undo={undo}
                  leave={() => game.current?.leave()}
                  order={(x, y) => feedback(game.current?.click(x, y))}
                  confirm={() => feedback(game.current?.confirm())}
                  move={(x, y) => game.current?.move(x, y)}
                  pan={(x, y) => game.current?.pan(i, x, y)}
                />
              </div>
            )
          })}
          {!stats && (
            <div className="text-muted-foreground absolute inset-0 grid place-items-center p-4 text-center text-sm">
              {failed
                ? "Live simulation unavailable. Try a recorded replay below."
                : "Loading simulation…"}
            </div>
          )}
        </div>
        <Playback
          zoom={zoom}
          magnify={magnify}
          stats={stats ?? null}
          paired={paired}
          total={total}
          seek={(tick) => {
            if (!game.current) return
            setNotice("")
            setPlaying(false)
            if (preferences.playing !== false) update({ ...preferences, playing: false })
            game.current.seek(tick)
          }}
          playing={playing}
          toggle={toggle}
          restart={restart}
          speed={preferences.speed}
          changeSpeed={(speed) => {
            game.current?.speed(speed)
            update({ ...preferences, speed })
          }}
        />
        {finished && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-x-2 border-t border-emerald-300/20 bg-emerald-300/5 pl-3 text-sm"
          >
            <span className="flex items-center gap-2 py-2 font-medium">
              <Flag className="size-4 text-emerald-300" />
              {result()}
            </span>
            <Button variant="ghost" className="text-primary text-xs" onClick={next}>
              Next course <ArrowRight />
            </Button>
          </div>
        )}
      </div>
      {paired ? (
        <p id="order-help" className="text-muted-foreground border-t px-4 py-3 text-sm">
          Both planners follow the same orders. Switch to Solo to command a squad.
        </p>
      ) : (
        <div className="flex flex-col gap-3 border-t bg-[#13171c] p-4 lg:border-t-0 lg:border-l">
          <Squads
            groups={groups}
            selected={group}
            waiting={stats?.waiting}
            arrivals={stats?.arrivals}
            reversed={stats?.reversed ?? 0}
            reverse={(id, enabled) => {
              markEdited(true)
              game.current?.reverse(id, enabled)
            }}
            finished={finished || stats?.target !== undefined}
            choose={select}
          />
          <div id="order-help" className="space-y-2 text-[13px] leading-relaxed text-[#bbc3ce]">
            <p>Drag a unit to preview its squad’s formation. Release to send the order.</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1">
                <CircleDot className="size-3.5" style={{ color: colors[group] }} /> Target
              </span>
              <span className="inline-flex items-center gap-1">
                <X className="size-3.5 text-[#ff818a]" /> Blocked
              </span>
              <span className="inline-flex items-center gap-1">
                <CircleAlert className="size-3.5 text-[#ff818a]" /> Stuck
              </span>
            </div>
            <div className="text-muted-foreground hidden grid-cols-2 gap-y-1.5 pt-1 text-xs lg:grid">
              {groups.length > 1 && (
                <span>
                  <kbd>1–{groups.length}</kbd> Select
                </span>
              )}
              <span>
                <kbd>←↑↓→</kbd> Aim
              </span>
              <span>
                <kbd>Enter</kbd> Move
              </span>
              <span>
                <kbd>Z</kbd> Undo
              </span>
            </div>
          </div>
          <div className="text-muted-foreground mt-auto border-t pt-3 text-[13px] leading-relaxed">
            <div className="text-foreground mb-1 flex items-center gap-2 font-semibold">
              <policy.icon className="size-4" style={{ color: policy.color }} />
              {policy.title}
            </div>
            {policy.strategy}
          </div>
        </div>
      )}
    </div>
  )
}
