import { render, screen, act } from "@testing-library/react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { HealthStatus } from "@/components/health-status"
import { jsonResponse } from "../helpers"

const healthy = { status: "ok", service: "Telecom Demo API", version: "1.0.0" }

describe("HealthStatus", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("shows a checking state until the first response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(healthy)))
    render(<HealthStatus />)

    expect(screen.getByText("Checking...")).toBeInTheDocument()
    expect(await screen.findByText("Telecom Demo API v1.0.0")).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith("/api/health")
  })

  it("reports the backend as offline on a non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(null, false, 503)))
    render(<HealthStatus />)

    expect(await screen.findByText("Backend offline")).toBeInTheDocument()
  })

  it("reports the backend as offline when the request throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))
    render(<HealthStatus />)

    expect(await screen.findByText("Backend offline")).toBeInTheDocument()
  })

  it("polls every 30 seconds and recovers once the backend is back", async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse(null, false, 503))
        .mockResolvedValue(jsonResponse(healthy))
    )
    const { unmount } = render(<HealthStatus />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByText("Backend offline")).toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(screen.getByText("Telecom Demo API v1.0.0")).toBeInTheDocument()

    unmount()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
