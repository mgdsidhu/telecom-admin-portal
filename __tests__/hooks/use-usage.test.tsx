import { renderHook, waitFor, act } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { useUsage, type UsageFilters, type UsageRecord } from "@/hooks/use-usage"
import { captureErrorLogs, jsonResponse } from "../helpers"

function record(id: number): UsageRecord {
  return {
    id,
    customer_id: 1,
    customer_name: "Ada Lovelace",
    type: "DATA",
    quantity: 120,
    cost: 1.5,
    recorded_at: "2026-01-01T00:00:00Z",
  }
}

function page(content: UsageRecord[], { hasNext = false, totalElements = content.length } = {}) {
  return jsonResponse({ content, page: 0, totalPages: 1, totalElements, hasNext })
}

function lastUrl() {
  return new URL(String(vi.mocked(fetch).mock.calls.at(-1)?.[0]), "http://localhost")
}

async function renderLoaded(filters: UsageFilters = {}) {
  const hook = renderHook((props: UsageFilters) => useUsage(props), { initialProps: filters })
  await waitFor(() => expect(hook.result.current.loading).toBe(false))
  return hook
}

describe("useUsage", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page([record(1)])))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("loads the first page of records", async () => {
    const { result } = await renderLoaded()

    expect(lastUrl().pathname).toBe("/api/usage")
    expect(Object.fromEntries(lastUrl().searchParams)).toEqual({ page: "0", size: "50" })
    expect(result.current.records).toEqual([record(1)])
    expect(result.current.totalElements).toBe(1)
    expect(result.current.error).toBeNull()
  })

  it("serializes every filter into the query string", async () => {
    await renderLoaded({
      type: "SMS",
      customerId: 7,
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
    })

    expect(Object.fromEntries(lastUrl().searchParams)).toEqual({
      page: "0",
      size: "50",
      type: "SMS",
      customerId: "7",
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
    })
  })

  it("appends the next page on loadMore", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(page([record(1)], { hasNext: true, totalElements: 2 }))
    const { result } = await renderLoaded()

    vi.mocked(fetch).mockResolvedValueOnce(page([record(2)], { totalElements: 2 }))
    act(() => result.current.loadMore())

    await waitFor(() => expect(result.current.records.map((r) => r.id)).toEqual([1, 2]))
    expect(lastUrl().searchParams.get("page")).toBe("1")
    expect(result.current.hasNext).toBe(false)
  })

  it("ignores loadMore when there is no next page", async () => {
    const { result } = await renderLoaded()

    act(() => result.current.loadMore())

    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it("tolerates a page response without content", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({}))
    const { result } = await renderLoaded()

    expect(result.current.records).toEqual([])
    expect(result.current.totalElements).toBe(0)
  })

  it("surfaces and logs a failed request with endpoint and status", async () => {
    const errorLog = captureErrorLogs()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 500))

    const { result } = await renderLoaded({ type: "CALL" })

    expect(result.current.error).toBe("Failed to fetch usage records")
    expect(errorLog).toHaveBeenCalledWith(
      "[useUsage] Failed to fetch usage records",
      expect.objectContaining({ endpoint: "/api/usage?page=0&size=50&type=CALL", status: 500 })
    )
  })

  it("falls back to a generic message for non-Error rejections", async () => {
    captureErrorLogs()
    vi.mocked(fetch).mockRejectedValueOnce("boom")

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Unknown error")
  })

  it("refresh reloads page 0", async () => {
    const { result } = await renderLoaded()

    await act(async () => {
      await result.current.refresh()
    })

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(lastUrl().searchParams.get("page")).toBe("0")
  })
})
