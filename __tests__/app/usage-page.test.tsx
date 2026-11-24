import { render, screen, fireEvent, within } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import UsagePage from "@/app/usage/page"
import { useUsage, type UsageRecord } from "@/hooks/use-usage"

vi.mock("next/navigation", () => ({ usePathname: () => "/usage" }))
// Polls /api/health on an interval; covered by its own test.
vi.mock("@/components/health-status", () => ({ HealthStatus: () => null }))
vi.mock("@/hooks/use-usage", () => ({ useUsage: vi.fn() }))

const call: UsageRecord = {
  id: 1,
  customer_id: 8,
  customer_name: "Ada Lovelace",
  type: "CALL",
  quantity: 12,
  cost: 2.4,
  recorded_at: null,
}

function mockUsage(overrides: Partial<ReturnType<typeof useUsage>> = {}) {
  const value = {
    records: [call],
    loading: false,
    loadingMore: false,
    error: null,
    hasNext: false,
    totalElements: 1,
    loadMore: vi.fn(),
    refresh: vi.fn(),
  }
  vi.mocked(useUsage).mockReturnValue({ ...value, ...overrides })
  return value
}

function lastFilters() {
  return vi.mocked(useUsage).mock.lastCall?.[0]
}

describe("UsagePage", () => {
  it("renders records with counts and formatted cost", () => {
    mockUsage()
    render(<UsagePage />)

    expect(screen.getByText("1 of 1 records")).toBeInTheDocument()
    expect(within(screen.getByRole("table")).getByText("$2.40")).toBeInTheDocument()
    expect(screen.getByText("End of results")).toBeInTheDocument()
  })

  it("shows loading, loading-more, and error states", () => {
    mockUsage({ loading: true })
    const { rerender } = render(<UsagePage />)
    expect(screen.getAllByText("Loading...").length).toBeGreaterThan(0)

    mockUsage({ loadingMore: true, hasNext: true })
    rerender(<UsagePage />)
    expect(screen.getByText("Loading more...")).toBeInTheDocument()

    mockUsage({ error: "Failed to fetch usage records" })
    rerender(<UsagePage />)
    expect(screen.getByText("Failed to fetch usage records")).toBeInTheDocument()
  })

  it("passes type, customer, and date filters to the hook and clears them", async () => {
    mockUsage()
    render(<UsagePage />)

    fireEvent.keyDown(screen.getByLabelText("Type"), { key: "Enter" })
    fireEvent.click(await screen.findByRole("option", { name: "SMS" }))
    fireEvent.change(screen.getByLabelText("Customer ID"), { target: { value: "8" } })
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } })
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-31" } })

    expect(lastFilters()).toEqual({
      type: "SMS",
      customerId: 8,
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
    })

    fireEvent.keyDown(screen.getByLabelText("Type"), { key: "Enter" })
    fireEvent.click(await screen.findByRole("option", { name: "All Types" }))
    fireEvent.change(screen.getByLabelText("Customer ID"), { target: { value: "" } })
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "" } })
    expect(lastFilters()).toMatchObject({ type: null, customerId: null, dateFrom: null })

    fireEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(lastFilters()).toEqual({})
  })
})
