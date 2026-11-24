import { render, screen, within } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { UsageTable } from "@/components/usage-table"
import type { UsageRecord } from "@/hooks/use-usage"

const records: UsageRecord[] = [
  {
    id: 1,
    customer_id: 3,
    customer_name: "Ada Lovelace",
    type: "CALL",
    quantity: 12,
    cost: 1234.5,
    recorded_at: "2026-02-01T08:00:00Z",
  },
  {
    id: 2,
    customer_id: 3,
    customer_name: "Ada Lovelace",
    type: "DATA",
    quantity: 512,
    cost: 0.1,
    recorded_at: null,
  },
  {
    id: 3,
    customer_id: 4,
    customer_name: "Grace Hopper",
    type: "SMS",
    quantity: 3,
    cost: 0,
    recorded_at: null,
  },
]

function cells(rowIndex: number) {
  const row = screen.getAllByRole("row")[rowIndex]
  return within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent?.trim())
}

describe("UsageTable", () => {
  it("renders the expected column headers", () => {
    render(<UsageTable records={records} />)

    const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent)
    expect(headers).toEqual(["ID", "Customer", "Type", "Quantity", "Cost", "Date"])
  })

  it("adds the unit for each usage type", () => {
    render(<UsageTable records={records} />)

    expect(cells(1)[3]).toBe("12 min")
    expect(cells(2)[3]).toBe("512 MB")
    expect(cells(3)[3]).toBe("3")
  })

  it("formats cost as USD with thousands separators", () => {
    render(<UsageTable records={records} />)

    expect(cells(1)[4]).toBe("$1,234.50")
    expect(cells(2)[4]).toBe("$0.10")
    expect(cells(3)[4]).toBe("$0.00")
  })

  it("formats the recorded date and falls back to a dash", () => {
    render(<UsageTable records={records} />)

    expect(cells(1)[5]).toBe(new Date("2026-02-01T08:00:00Z").toLocaleDateString())
    expect(cells(2)[5]).toBe("-")
  })
})
