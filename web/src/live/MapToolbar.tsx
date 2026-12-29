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
  magnify: (value: number) => void
  zoom: number
}

export function MapToolbar({ paired, stats, squad, notice, undo, magnify, zoom }: Props) {
  const hint =
    zoom > 1 ? "Tap to move · Drag open ground to pan" : "Tap a unit to select, then tap to move"
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b px-1 pl-3 text-xs sm:text-[13px]">
      {paired ? (
        <span className="text-muted-foreground col-span-2 flex items-center gap-2">
          {zoom > 1 ? <Move className="size-4" /> : <LockKeyhole className="size-4" />}
          {zoom > 1 ? "Drag to pan" : "Original orders"}
        </span>
      ) : (
        <>
          <span
            aria-live="polite"
            className="flex items-center gap-2 font-medium whitespace-nowrap"
          >
            {squad && (
              <>
                <span
                  className="grid size-5 shrink-0 place-items-center rounded font-mono text-xs font-bold text-black"
                  style={{ backgroundColor: colors[squad.id] }}
                >
                  {squad.id + 1}
                </span>
                <span className="first-letter:uppercase max-[370px]:hidden">
                  {kinds[squad.kind]}
                </span>
                <span className="min-[371px]:hidden">Squad</span>
              </>
            )}
          </span>
          <span
            role="status"
            className={cn(
              "col-span-full row-start-2 flex min-h-8 items-center pb-1 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:min-h-4 sm:border-l sm:pb-0 sm:pl-3",
              notice ? "text-white" : "text-muted-foreground",
            )}
          >
            {stats?.target !== undefined ? "Replaying to the selected time…" : notice || hint}
          </span>
        </>
      )}
      <div className="text-muted-foreground col-start-3 row-start-1 flex items-center">
        {!paired && (
          <Tooltip content="Undo last command · Z on map">
            <Button
              disabled={!stats?.canUndo || stats.target !== undefined}
              size="icon-lg"
              variant="ghost"
              aria-label="Undo last command"
              onClick={undo}
            >
              <Undo2 />
            </Button>
          </Tooltip>
        )}
        <Tooltip content="Zoom out">
          <Button
            disabled={!stats || zoom === 1}
            size="icon-lg"
            variant="ghost"
            aria-label="Zoom out"
            onClick={() => magnify(zoom / 2)}
          >
            <Minus />
          </Button>
        </Tooltip>
        <Tooltip content="Fit map">
          <Button
            disabled={!stats}
            className="px-2 font-mono text-xs text-[#c4cdda]"
            variant="ghost"
            aria-label="Fit map"
            onClick={() => magnify(1)}
          >
            <Scan className="max-[371px]:hidden" />
            {zoom}×
          </Button>
        </Tooltip>
        <Tooltip content="Zoom in">
          <Button
            disabled={!stats || zoom === 4}
            size="icon-lg"
            variant="ghost"
            aria-label="Zoom in"
            onClick={() => magnify(zoom * 2)}
          >
            <Plus />
          </Button>
        </Tooltip>
      </div>
    </div>
  )
}
