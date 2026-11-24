import { renderHook, waitFor, act } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { useCustomers, type Customer } from "@/hooks/use-customers"
import { captureErrorLogs, jsonResponse } from "../helpers"

const ada: Customer = {
  id: 1,
  first_name: "Ada",
  last_name: "Lovelace",
  email: "ada@example.com",
  phone: "555-0100",
  plan_id: 2,
  plan_name: "Standard",
  status: "ACTIVE",
  balance: 12.3,
  activated_at: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
}

const newCustomer = {
  firstName: "Grace",
  lastName: "Hopper",
  email: "grace@example.com",
  phone: "555-0101",
  planId: 2,
}

async function renderLoaded() {
  const hook = renderHook(() => useCustomers())
  await waitFor(() => expect(hook.result.current.loading).toBe(false))
  return hook
}

describe("useCustomers", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse([ada])))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("loads customers on mount", async () => {
    const { result } = renderHook(() => useCustomers())

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(fetch).toHaveBeenCalledWith("/api/customers")
    expect(result.current.customers).toEqual([ada])
    expect(result.current.error).toBeNull()
  })

  it("surfaces and logs an error with endpoint and status when the list request fails", async () => {
    const errorLog = captureErrorLogs()
    vi.mocked(fetch).mockResolvedValue(jsonResponse(null, false, 503))

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Failed to fetch customers")
    expect(result.current.customers).toEqual([])
    expect(errorLog).toHaveBeenCalledWith(
      "[useCustomers] Failed to fetch customers",
      expect.objectContaining({ endpoint: "/api/customers", status: 503 })
    )
  })

  it("reports network failures", async () => {
    captureErrorLogs()
    vi.mocked(fetch).mockRejectedValue(new TypeError("Network down"))

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Network down")
  })

  it("falls back to a generic message for non-Error rejections", async () => {
    captureErrorLogs()
    vi.mocked(fetch).mockRejectedValue("boom")

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Unknown error")
  })

  it("posts a camelCase body and appends the created customer", async () => {
    const { result } = await renderLoaded()
    const created = { ...ada, id: 2, first_name: "Grace", last_name: "Hopper" }
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(created))

    let returned: Customer | undefined
    await act(async () => {
      returned = await result.current.createCustomer(newCustomer)
    })

    expect(fetch).toHaveBeenLastCalledWith("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newCustomer),
    })
    expect(returned).toEqual(created)
    expect(result.current.customers.map((c) => c.id)).toEqual([1, 2])
  })

  it("throws on a failed create and never logs customer PII", async () => {
    const errorLog = captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 400))

    await expect(result.current.createCustomer(newCustomer)).rejects.toThrow(
      "Failed to create customer"
    )

    expect(result.current.customers).toEqual([ada])
    expect(errorLog).toHaveBeenCalledWith(
      "[useCustomers] Failed to create customer",
      expect.objectContaining({ status: 400 })
    )
    const logged = JSON.stringify(errorLog.mock.calls)
    expect(logged).not.toContain("grace@example.com")
    expect(logged).not.toContain("Hopper")
    expect(logged).not.toContain("555-0101")
  })

  it("puts the update to the customer's URL and replaces it in state", async () => {
    const { result } = await renderLoaded()
    const updated = { ...ada, status: "SUSPENDED" as const }
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(updated))

    await act(async () => {
      await result.current.updateCustomer(1, { ...newCustomer, status: "SUSPENDED" })
    })

    expect(fetch).toHaveBeenLastCalledWith(
      "/api/customers/1",
      expect.objectContaining({ method: "PUT" })
    )
    expect(result.current.customers).toEqual([updated])
  })

  it("throws on a failed update and keeps the original row", async () => {
    const errorLog = captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 404))

    await expect(result.current.updateCustomer(1, newCustomer)).rejects.toThrow(
      "Failed to update customer"
    )

    expect(result.current.customers).toEqual([ada])
    expect(errorLog).toHaveBeenCalledWith(
      "[useCustomers] Failed to update customer",
      expect.objectContaining({ customerId: 1, status: 404 })
    )
  })

  it("deletes a customer and removes it from state", async () => {
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null))

    await act(async () => {
      await result.current.deleteCustomer(1)
    })

    expect(fetch).toHaveBeenLastCalledWith("/api/customers/1", { method: "DELETE" })
    expect(result.current.customers).toEqual([])
  })

  it("throws on a failed delete and keeps the row", async () => {
    captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 409))

    await expect(result.current.deleteCustomer(1)).rejects.toThrow("Failed to delete customer")
    expect(result.current.customers).toEqual([ada])
  })

  it("refetches on demand", async () => {
    const { result } = await renderLoaded()

    await act(async () => {
      await result.current.fetchCustomers()
    })

    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
