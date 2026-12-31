import { useEffect, useState, type ComponentProps, type ReactNode } from "react"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const sizeClasses = {
  sm: "size-4",
  default: "size-5",
  lg: "size-6",
} as const

export type SpinSize = keyof typeof sizeClasses

export type SpinProps = Omit<ComponentProps<"div">, "children"> & {
  spinning?: boolean
  size?: SpinSize
  tip?: ReactNode
  indicator?: ReactNode
  delay?: number
  contentClassName?: string
  children?: ReactNode
}

function useDelayedSpinning(spinning: boolean, delay: number) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (!spinning || delay <= 0) return
    const timer = window.setTimeout(() => setShown(true), delay)
    return () => {
      window.clearTimeout(timer)
      setShown(false)
    }
  }, [spinning, delay])

  if (!spinning) return false
  return delay <= 0 || shown
}

export function Spin({
  spinning = true,
  size = "default",
  tip,
  indicator,
  delay = 0,
  className,
  contentClassName,
  children,
  ...props
}: SpinProps) {
  const active = useDelayedSpinning(spinning, delay)
  const icon = indicator ?? (
    <Spinner
      animating={active}
      className={cn("text-muted-foreground", sizeClasses[size])}
    />
  )

  if (!children) {
    if (!active) return null
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-slot="spin"
        className={cn(
          "flex flex-col items-center justify-center gap-2 text-muted-foreground",
          className,
        )}
        {...props}
      >
        {icon}
        {tip && <span className="text-xs font-medium">{tip}</span>}
      </div>
    )
  }

  return (
    <div
      data-slot="spin-container"
      aria-busy={active || undefined}
      className={cn("relative flex min-h-0 flex-1 flex-col", className)}
      {...props}
    >
      <div
        data-slot="spin-content"
        className={cn(
          "flex min-h-0 flex-1 flex-col motion-safe:transition-opacity motion-safe:duration-200",
          active && "pointer-events-none opacity-55 select-none",
          contentClassName,
        )}
      >
        {children}
      </div>
      {active && (
        <div
          role="status"
          aria-live="polite"
          data-slot="spin-overlay"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-background/40 backdrop-blur-[1px]"
        >
          <span className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-background/85 px-3.5 py-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06] backdrop-blur-md dark:bg-card/85 dark:ring-white/[0.08]">
            {icon}
            {tip && (
              <span className="text-xs font-medium text-muted-foreground">
                {tip}
              </span>
            )}
          </span>
        </div>
      )}
    </div>
  )
}
