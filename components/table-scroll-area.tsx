import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Single scroll container (both axes) for a data table inside a fixed-height card.
 *
 * The shadcn `Table` wraps itself in its own `overflow-x-auto` div. Nested inside a vertically
 * scrolling parent, that inner div puts the horizontal scrollbar below the last row (unreachable
 * on long lists) and becomes the sticky header's scroll ancestor, so the header never sticks.
 * Making it `overflow: visible` lets this element own both scroll axes.
 */
export function TableScrollArea({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="table-scroll-area"
      className={cn(
        "h-full overflow-auto [&_[data-slot=table-container]]:overflow-visible",
        className
      )}
      {...props}
    />
  )
}

/**
 * Keeps the row actions column pinned to the right edge while the table scrolls horizontally.
 *
 * The cell needs an opaque background so scrolled cells do not show through it, which hides the
 * row's translucent hover and selected colours. The `tr:hover` / `tr[data-state=selected]` variants
 * repaint it with the same colours pre-mixed over the card background. The hover one sits behind
 * `@media (hover: hover)` like Tailwind's own `hover:` on the row, so touch taps leave both alone.
 */
export const stickyActionsClassName =
  "bg-card sticky right-0 z-[1] w-[100px] text-right shadow-[inset_1px_0_0_var(--border)] [@media(hover:hover)]:[tr:hover>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] [tr[data-state=selected]>&]:bg-muted"
