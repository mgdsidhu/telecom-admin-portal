import { renderHook, waitFor, act } from "@testing-library/react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { useDashboardStats } from "@/hooks/use-dashboard-stats"

const stats = {
  active_customers: 3,
  monthly_revenue: 80,
  open_tickets: 5,
  devices_in_use: 7,
}

const payloads: Record<string, unknown> = {
  "/api/dashboard/stats": stats,
  "/api/dashboard/customers-by-plan": [{ name: "Basic", value: 2 }],
  "/api/dashboard/devices-by-status": [{ name: "ASSIGNED", value: 7 }],
  "/api/dashboard/tickets-by-status": [{ name: "OPEN", value: 5 }],
  "/api/dashboard/revenue-by-plan": [{ name: "Basic", revenue: 40 }],
}

function stubFetch(overrides: { fail?: string; failBody?: unknown } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === overrides.fail) {
        return { ok: false, status: 500, json: async () => overrides.failBody ?? null } as Response
      }
      return { ok: true, status: 200, json: async () => payloads[url] } as Response
    })
  )
}

describe("useDashboardStats", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("fetches every dashboard endpoint once", async () => {
    stubFetch()
    const { result } = renderHook(() => useDashboardStats())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(5)
    Object.keys(payloads).forEach((url) => expect(fetch).toHaveBeenCalledWith(url))
  })

  it("populates every slice of dashboard state", async () => {
    stubFetch()
    const { result } = renderHook(() => useDashboardStats())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.stats).toEqual(stats)
    expect(result.current.customersByPlan).toEqual([{ name: "Basic", value: 2 }])
    expect(result.current.devicesByStatus).toEqual([{ name: "ASSIGNED", value: 7 }])
    expect(result.current.ticketsByStatus).toEqual([{ name: "OPEN", value: 5 }])
    expect(result.current.revenueByPlan).toEqual([{ name: "Basic", revenue: 40 }])
    expect(result.current.error).toBeNull()
  })

  it("reports an error and leaves stats null when the stats call fails", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    stubFetch({ fail: "/api/dashboard/stats" })
    const { result } = renderHook(() => useDashboardStats())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe("Failed to fetch dashboard data")
    expect(result.current.stats).toBeNull()
    expect(errorLog).toHaveBeenCalledWith(
      "[useDashboardStats] Failed to fetch dashboard stats",
      expect.objectContaining({ endpoint: "/api/dashboard/stats", status: 500 })
    )
  })

  it("does not store a chart endpoint's error body as chart data", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    stubFetch({
      fail: "/api/dashboard/revenue-by-plan",
      failBody: {
        title: "Internal Server Error",
        status: 500,
        detail: "An unexpected error occurred.",
      },
    })
    const { result } = renderHook(() => useDashboardStats())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe(
      "Failed to fetch dashboard data: An unexpected error occurred."
    )
    expect(result.current.revenueByPlan).toEqual([])
    expect(result.current.stats).toBeNull()
    expect(errorLog).toHaveBeenCalledWith(
      "[useDashboardStats] Failed to fetch dashboard stats",
      expect.objectContaining({ endpoint: "/api/dashboard/revenue-by-plan", status: 500 })
    )
  })

  it("falls back to a generic message for non-Error rejections", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue("boom"))
    const { result } = renderHook(() => useDashboardStats())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe("Unknown error")
  })

  it("refetches on demand", async () => {
    stubFetch()
    const { result } = renderHook(() => useDashboardStats())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.fetchStats()
    })

    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(10)
  })
})
