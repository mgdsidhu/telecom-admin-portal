import { renderHook, waitFor, act } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { useTickets, type Ticket, type TicketFilters } from "@/hooks/use-tickets"
import { captureErrorLogs, jsonResponse } from "../helpers"

function ticket(id: number, overrides: Partial<Ticket> = {}): Ticket {
  return {
    id,
    customer_id: 1,
    customer_name: "Ada Lovelace",
    subject: `Ticket ${id}`,
    description: null,
    priority: "MEDIUM",
    status: "OPEN",
    created_at: "2026-01-01T00:00:00Z",
    resolved_at: null,
    ...overrides,
  }
}

function page(content: Ticket[], { hasNext = false, totalElements = content.length } = {}) {
  return jsonResponse({ content, page: 0, totalPages: 1, totalElements, hasNext })
}

function requestedUrl(call = -1) {
  const calls = vi.mocked(fetch).mock.calls
  return new URL(String(calls.at(call)?.[0]), "http://localhost")
}

async function renderLoaded(filters: TicketFilters = {}) {
  const hook = renderHook((props: TicketFilters) => useTickets(props), { initialProps: filters })
  await waitFor(() => expect(hook.result.current.loading).toBe(false))
  return hook
}

describe("useTickets", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page([ticket(1)])))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("requests the first page of 50 with no filters", async () => {
    const { result } = await renderLoaded()

    const url = requestedUrl()
    expect(url.pathname).toBe("/api/tickets")
    expect(Object.fromEntries(url.searchParams)).toEqual({ page: "0", size: "50" })
    expect(result.current.tickets).toEqual([ticket(1)])
    expect(result.current.totalElements).toBe(1)
    expect(result.current.hasNext).toBe(false)
  })

  it("passes priority, status, and customer filters as query params", async () => {
    await renderLoaded({ priority: "HIGH", status: "OPEN", customerId: 42 })

    expect(Object.fromEntries(requestedUrl().searchParams)).toEqual({
      page: "0",
      size: "50",
      priority: "HIGH",
      status: "OPEN",
      customerId: "42",
    })
  })

  it("refetches from page 0 when filters change", async () => {
    const { rerender } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(page([ticket(9, { priority: "URGENT" })]))

    rerender({ priority: "URGENT" })

    await waitFor(() => expect(requestedUrl().searchParams.get("priority")).toBe("URGENT"))
    expect(requestedUrl().searchParams.get("page")).toBe("0")
  })

  it("appends the next page on loadMore and stops when hasNext is false", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(page([ticket(1)], { hasNext: true, totalElements: 2 }))
    const { result } = await renderLoaded()
    expect(result.current.hasNext).toBe(true)

    vi.mocked(fetch).mockResolvedValueOnce(page([ticket(2)], { hasNext: false, totalElements: 2 }))
    act(() => result.current.loadMore())

    await waitFor(() => expect(result.current.tickets.map((t) => t.id)).toEqual([1, 2]))
    expect(requestedUrl().searchParams.get("page")).toBe("1")
    expect(result.current.loadingMore).toBe(false)

    act(() => result.current.loadMore())
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it("tolerates a page response without content", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({}))
    const { result } = await renderLoaded()

    expect(result.current.tickets).toEqual([])
    expect(result.current.hasNext).toBe(false)
    expect(result.current.totalElements).toBe(0)
  })

  it("surfaces and logs a failed fetch with the endpoint and status", async () => {
    const errorLog = captureErrorLogs()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 502))

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Failed to fetch tickets")
    expect(errorLog).toHaveBeenCalledWith(
      "[useTickets] Failed to fetch tickets",
      expect.objectContaining({ endpoint: "/api/tickets?page=0&size=50", status: 502 })
    )
  })

  it("refresh reloads the first page", async () => {
    const { result } = await renderLoaded()

    await act(async () => {
      await result.current.refresh()
    })

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(requestedUrl().searchParams.get("page")).toBe("0")
  })

  it("creates a ticket and reloads the list", async () => {
    const { result } = await renderLoaded()
    const body = { customerId: 1, subject: "No signal", priority: "HIGH" as const }
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(ticket(5, { subject: "No signal" })))
      .mockResolvedValueOnce(page([ticket(5), ticket(1)]))

    await act(async () => {
      await result.current.createTicket(body)
    })

    expect(vi.mocked(fetch).mock.calls[1]).toEqual([
      "/api/tickets",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    ])
    await waitFor(() => expect(result.current.tickets.map((t) => t.id)).toEqual([5, 1]))
  })

  it("throws when creating a ticket fails", async () => {
    const errorLog = captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 400))

    await expect(
      result.current.createTicket({ customerId: 1, subject: "x", priority: "LOW" })
    ).rejects.toThrow("Failed to create ticket")
    expect(errorLog).toHaveBeenCalledWith(
      "[useTickets] Failed to create ticket",
      expect.objectContaining({ status: 400 })
    )
  })

  it("updates a ticket in place", async () => {
    const { result } = await renderLoaded()
    const updated = ticket(1, { status: "RESOLVED" })
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(updated))

    await act(async () => {
      await result.current.updateTicket(1, { subject: "Ticket 1", status: "RESOLVED" })
    })

    expect(fetch).toHaveBeenLastCalledWith(
      "/api/tickets/1",
      expect.objectContaining({ method: "PUT" })
    )
    expect(result.current.tickets).toEqual([updated])
  })

  it("throws when updating a ticket fails", async () => {
    captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 404))

    await expect(result.current.updateTicket(1, { subject: "x" })).rejects.toThrow(
      "Failed to update ticket"
    )
    expect(result.current.tickets).toEqual([ticket(1)])
  })

  it("deletes a ticket", async () => {
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null))

    await act(async () => {
      await result.current.deleteTicket(1)
    })

    expect(fetch).toHaveBeenLastCalledWith("/api/tickets/1", { method: "DELETE" })
    expect(result.current.tickets).toEqual([])
  })

  it("throws when deleting a ticket fails", async () => {
    captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 500))

    await expect(result.current.deleteTicket(1)).rejects.toThrow("Failed to delete ticket")
    expect(result.current.tickets).toEqual([ticket(1)])
  })
})
