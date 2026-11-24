const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

const compactCurrencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  // Without an explicit minimum, Node 22's ICU pads to "$10.0K" while Node 24 prints "$10K".
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

/** Formats a dollar amount for display, e.g. `31331.01` -> `$31,331.01`. */
export function formatCurrency(value: number): string {
  return currencyFormatter.format(value)
}

/** Short form for chart axes, e.g. `12500` -> `$12.5K`. */
export function formatCompactCurrency(value: number): string {
  return compactCurrencyFormatter.format(value)
}
