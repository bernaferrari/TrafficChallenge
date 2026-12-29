import { Button } from "@/components/ui/button"
import { ChevronsLeft } from "lucide-react"
import type { CSSProperties } from "react"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"
import { colors, kinds } from "./units"
import type { World } from "./engine"

export function Squads({
  groups,
  selected,
  choose,
  reverse,
  reversed,
  waiting,
  arrivals,
  finished,
}: {
  groups: World["groups"]
  selected: number
  choose: (id: number) => void
  reversed: number
  reverse: (id: number, enabled: boolean) => void
  arrivals: ReadonlyMap<number, number> | undefined
  waiting: ReadonlySet<number> | undefined
  finished: boolean
}) {
  const backing = (id: number) => !!(reversed & (1 << id))
  const current = groups.find((g) => g.id === selected)
  const active = backing(selected)
  if (!groups.length)
    return (
      <div aria-hidden className="grid grid-cols-1 gap-1.5 pt-6 lg:gap-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-muted h-11 rounded-lg border lg:h-14" />
        ))}
        <div className="col-span-full h-11 rounded-lg border" />
      </div>
    )
  return (
    <div>
      <div
        id="squad-label"
        className="text-muted-foreground mb-2 flex items-center justify-between text-xs font-medium"
      >
        Squads <span className="pr-0 lg:pr-10">Settled</span>
      </div>
      <RadioGroup
        aria-labelledby="squad-label"
        value={selected}
        onValueChange={choose}
        className={cn(
          "grid gap-1.5 sm:grid-cols-1 lg:gap-2",
          groups.length <= 3 ? "max-sm:auto-cols-fr max-sm:grid-flow-col" : "max-sm:grid-cols-2",
        )}
      >
        {groups.map((g) => (
          <RadioGroupItem
            key={g.id}
            value={g.id}
            aria-label={`Squad ${g.id + 1}, ${g.count} ${kinds[g.kind]}, ${g.length} by ${g.width}, top speed ${g.speed} units per second, ${arrivals?.get(g.id) ?? 0} settled${backing(g.id) ? ", reverse gear" : ""}${waiting?.has(g.id) ? ", waiting for orders" : ""}`}
            style={{ "--squad": colors[g.id] } as CSSProperties}
            className="relative min-h-11 overflow-hidden py-1.5 max-sm:justify-center max-sm:gap-1 max-sm:px-1 max-sm:text-xs lg:min-h-14 max-lg:[&>span:last-child]:hidden lg:[&>span:last-child]:ml-0"
          >
            <span className="grid size-5 shrink-0 place-items-center rounded bg-(--squad) font-mono text-xs font-bold text-black">
              {g.id + 1}
            </span>
            <span className="grid text-left sm:hidden">
              <span className="first-letter:uppercase">{kinds[g.kind].split(" ")[0]}</span>
              <span className="font-mono text-[11px] text-(--squad)">
                {waiting?.has(g.id) ? "Waiting" : (arrivals?.get(g.id) ?? 0) + "/" + g.count}
                {backing(g.id) && " R"}
              </span>
            </span>
            <span className="hidden min-w-0 items-center gap-2 text-left sm:flex lg:grid lg:gap-0.5">
              <span className="whitespace-nowrap first-letter:uppercase">{kinds[g.kind]}</span>
              <span className="text-muted-foreground text-[11px]">
                {waiting?.has(g.id) ? (
                  "Waiting"
                ) : (
                  <span className="font-mono">
                    {g.length}×{g.width} · {g.speed} u/s
                  </span>
                )}
                {backing(g.id) && <span className="text-primary"> · R</span>}
              </span>
            </span>
            <span className="ml-auto hidden font-mono text-xs text-(--squad) sm:block" aria-hidden>
              {arrivals?.get(g.id) ?? 0}/{g.count}
            </span>
            <span
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-(--squad) motion-safe:transition-transform motion-safe:duration-200"
              style={{ transform: "scaleX(" + (arrivals?.get(g.id) ?? 0) / g.count + ")" }}
            />
          </RadioGroupItem>
        ))}
      </RadioGroup>
      {current && (
        <Button
          className="aria-pressed:border-primary aria-pressed:text-primary mt-2 w-full text-[13px]"
          variant="outline"
          size="default"
          aria-pressed={active}
          disabled={finished}
          onClick={() => {
            reverse(selected, !active)
          }}
        >
          <ChevronsLeft />{" "}
          {current.kind === "infantry" ? "Walk backward" : `Reverse squad ${selected + 1}`}
        </Button>
      )}
    </div>
  )
}
