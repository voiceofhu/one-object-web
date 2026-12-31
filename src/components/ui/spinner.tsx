import * as React from "react"
import { cn } from "@/lib/utils"

const OPACITIES = [
  1, 0.88, 0.77, 0.67, 0.58, 0.5, 0.43, 0.36, 0.3, 0.25, 0.2, 0.16,
]

const SPINNER_CSS = `
@keyframes one-ui-spinner {
  to { transform: rotate(1turn); }
}
@media (prefers-reduced-motion: no-preference) {
  [data-slot="spinner"][data-animating="true"] > [data-slot="spinner-wheel"] {
    transform-origin: center;
    transform-box: view-box;
    animation: one-ui-spinner 0.9s steps(${OPACITIES.length}) infinite;
  }
}
`

const SWEEP_TEXT_CSS = `
@keyframes one-ui-text-sweep-shine {
  0% { background-position: 180% 0; }
  100% { background-position: -80% 0; }
}
@media (prefers-reduced-motion: reduce) {
  [data-slot="sweep-shine-text"] {
    animation: none !important;
    background-image: none !important;
    -webkit-text-fill-color: currentColor !important;
    color: inherit !important;
  }
}
`

export type SpinnerProps = React.ComponentProps<"svg"> & {
  animating?: boolean
  hidesWhenStopped?: boolean
}

function Spinner({
  className,
  animating = true,
  hidesWhenStopped = false,
  ...props
}: SpinnerProps) {
  if (!animating && hidesWhenStopped) return null

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role="status"
      aria-label="Loading"
      data-slot="spinner"
      data-animating={animating ? "true" : "false"}
      className={cn("size-4 shrink-0 text-current", className)}
      {...props}
    >
      <style>{SPINNER_CSS}</style>
      <g data-slot="spinner-wheel" fill="currentColor">
        {OPACITIES.map((opacity, index) => (
          <rect
            key={index}
            data-slot="spinner-spoke"
            x="10.9"
            y="1"
            width="2.2"
            height="5.6"
            rx="1.1"
            opacity={opacity}
            transform={`rotate(${(-360 * index) / OPACITIES.length} 12 12)`}
          />
        ))}
      </g>
    </svg>
  )
}

export type SweepShineTextProps = React.ComponentProps<"span"> & {
  animating?: boolean
  duration?: number
}

function SweepShineText({
  className,
  animating = true,
  duration = 1.8,
  style,
  children,
  ...props
}: SweepShineTextProps) {
  return (
    <span
      data-slot="sweep-shine-text"
      data-animating={animating ? "true" : "false"}
      className={cn("inline-block bg-clip-text font-medium", className)}
      style={
        animating
          ? {
              backgroundImage:
                "linear-gradient(110deg, color-mix(in srgb, currentColor 42%, transparent) 32%, currentColor 50%, color-mix(in srgb, currentColor 42%, transparent) 68%)",
              backgroundSize: "240% 100%",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: `one-ui-text-sweep-shine ${duration}s linear infinite`,
              ...style,
            }
          : style
      }
      {...props}
    >
      <style>{SWEEP_TEXT_CSS}</style>
      {children}
    </span>
  )
}

export { Spinner, SweepShineText }
