import { render, screen } from "@testing-library/react"
import { cloneElement, type ReactElement } from "react"
import { describe, it, expect, vi } from "vitest"
import DashboardPage from "@/app/dashboard/page"
import { useDashboardStats } from "@/hooks/use-dashboard-stats"

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }))
// Polls /api/health on an interval; covered by its own test.
vi.mock("@/components/health-status", () => ({ HealthStatus: () => null }))
vi.mock("@/hooks/use-dashboard-stats", () => ({ useDashboardStats: vi.fn() }))
// ResponsiveContainer measures its parent, which is always 0x0 in jsdom; give charts a fixed size.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>()
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number }> }) =>
      cloneElement(children, { width: 800, height: 400 } as { width: number }),
  }
})

const planNames = [
  "Basic",
  "Standard",
  "Premium",
  "Unlimited",
  "Family Share",
  "Business Starter",
  "Business Pro",
  "Student",
]

function mockStats(overrides: Partial<ReturnType<typeof useDashboardStats>> = {}) {
  vi.mocked(useDashboardStats).mockReturnValue({
    stats: {
      active_customers: 399,
      monthly_revenue: 31331.01,
      open_tickets: 135,
      devices_in_use: 425,
    },
    customersByPlan: planNames.map((name, i) => ({ name, value: i + 1 })),
    devicesByStatus: [{ name: "ASSIGNED", value: 425 }],
    ticketsByStatus: [{ name: "OPEN", value: 135 }],
    revenueByPlan: planNames.map((name, i) => ({ name, revenue: (i + 1) * 1000.5 })),
    loading: false,
    error: null,
    fetchStats: vi.fn(),
    ...overrides,
  })
}

function axisTicks() {
  return Array.from(document.querySelectorAll(".recharts-cartesian-axis-tick-value")).map(
    (tick) => tick.textContent
  )
}

describe("DashboardPage", () => {
  it("renders KPI cards with monthly revenue formatted as USD", () => {
    mockStats()
    render(<DashboardPage />)

    expect(screen.getByText("399")).toBeInTheDocument()
    expect(screen.getByText("$31,331.01")).toBeInTheDocument()
    expect(screen.getByText("135")).toBeInTheDocument()
    expect(screen.getByText("425")).toBeInTheDocument()
  })

  it("labels every plan on the revenue chart and formats its value axis", () => {
    mockStats()
    render(<DashboardPage />)

    const ticks = axisTicks()
    for (const name of planNames) {
      expect(ticks).toContain(name)
    }
    expect(ticks.some((tick) => /^\$\d+(\.\d)?K$/.test(tick ?? ""))).toBe(true)
  })

  it("falls back to zeroes when stats are missing", () => {
    mockStats({ stats: null })
    render(<DashboardPage />)

    expect(screen.getByText("$0.00")).toBeInTheDocument()
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(3)
  })

  it("shows loading and error states", () => {
    mockStats({ loading: true })
    const { rerender } = render(<DashboardPage />)
    expect(screen.getByText("Loading dashboard...")).toBeInTheDocument()

    mockStats({ error: "Failed to fetch stats" })
    rerender(<DashboardPage />)
    expect(screen.getByText("Failed to fetch stats")).toBeInTheDocument()
  })
})
