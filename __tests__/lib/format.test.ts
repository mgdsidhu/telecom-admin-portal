import { describe, it, expect } from "vitest"
import { formatCompactCurrency, formatCurrency } from "@/lib/format"

describe("formatCurrency", () => {
  it.each([
    [31331.01, "$31,331.01"],
    [0, "$0.00"],
    [12.3, "$12.30"],
    [1234567.891, "$1,234,567.89"],
    [-5, "-$5.00"],
  ])("formats %s as %s", (value, expected) => {
    expect(formatCurrency(value)).toBe(expected)
  })
})

describe("formatCompactCurrency", () => {
  it.each([
    [0, "$0"],
    [950, "$950"],
    [2500, "$2.5K"],
    [10000, "$10K"],
    [1_250_000, "$1.3M"],
  ])("formats %s as %s", (value, expected) => {
    expect(formatCompactCurrency(value)).toBe(expected)
  })
})
