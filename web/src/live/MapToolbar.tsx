import { Minus, Plus, Scan, Undo2, Move, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip } from "@/components/ui/tooltip"
import { colors, kinds } from "./units"
import type { World } from "./engine"
import type { Stats } from "./Playback"
import { cn } from "@/lib/utils"

type Props = {
  paired: boolean
  stats?: Stats
  squad?: World["groups"][number]
  notice: string
  undo: () => void
  zoom: number
}

export function MapToolbar({ paired, stats, squad, notice, undo, zoom }: Props) {
  const seeking = stats?.target !== undefined
  const hint = zoom > 1 ? "Drag to pan" : "Tap map to move"
  return (
    <div className="flex min-h-11 items-center gap-2 border-b pr-1 pl-4 text-xs sm:gap-3 sm:text-[13px]">
      {paired ? (
        <span className="text-muted-foreground flex items-center gap-2">
          {zoom > 1 ? <Move className="size-4" /> : <LockKeyhole className="size-4" />}
          {zoom > 1 ? "Drag to pan" : "Original orders"}
        </span>
      ) : (
        <>
          {squad && (
            <span
              aria-live="polite"
              className={cn(
                "flex shrink-0 items-center gap-2 font-medium",
                (notice || seeking) && "max-sm:hidden",
              )}
            >
              <span
                className="grid size-5 place-items-center rounded font-mono text-xs font-bold text-black"
                style={{ backgroundColor: colors[squad.id] }}
              >
                {squad.id + 1}
              </span>
              <span className="first-letter:uppercase">{kinds[squad.kind]}</span>
            </span>
          )}
          <span
            role="status"
            className={cn(
              "min-w-0",
              notice ? "text-white" : "text-muted-foreground",
              !notice && !seeking && "border-l pl-2 sm:pl-3",
            )}
          >
            {seeking ? "Seeking…" : notice || hint}
          </span>
          <Tooltip content="Undo last command · Z on map">
            <Button
              disabled={!stats?.canUndo || seeking}
              size="icon-lg"
              className="ml-auto"
              variant="ghost"
              aria-label="Undo last command"
              onClick={undo}
            >
              <Undo2 />
            </Button>
          </Tooltip>
        </>
      )}
    </div>
  )
}

export function MapZoom({
  zoom,
  magnify,
  disabled,
}: {
  zoom: number
  magnify: (level: number) => void
  disabled: boolean
}) {
  return (
    <div role="group" aria-label="Map zoom" className="ml-auto flex rounded-xl bg-white/[.055]">
      {[
        { label: "Zoom out", Icon: Minus, level: zoom / 2 },
        { label: "Fit map", Icon: Scan, level: 1 },
        { label: "Zoom in", Icon: Plus, level: zoom * 2 },
      ].map(({ label, Icon, level }) => (
        <Tooltip key={label} content={label}>
          <Button
            disabled={disabled || level < 1 || level > 4}
            size="icon-lg"
            variant="ghost"
            aria-label={label}
            onClick={() => magnify(level)}
          >
            <Icon className="size-[18px]" />
          </Button>
        </Tooltip>
      ))}
    </div>
  )
}
