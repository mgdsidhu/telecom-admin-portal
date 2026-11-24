import { renderHook, waitFor, act } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { useDevices, type Device } from "@/hooks/use-devices"
import { captureErrorLogs, jsonResponse } from "../helpers"

const pixel: Device = {
  id: 7,
  imei: "359075143427960",
  model: "Google Pixel 8",
  sim_number: "8901812259911791304",
  customer_id: 3,
  customer_name: "Ada Lovelace",
  status: "ASSIGNED",
  assigned_at: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
}

const payload = { imei: "123456789012345", model: "iPhone 15", simNumber: "8901", customerId: null }

async function renderLoaded() {
  const hook = renderHook(() => useDevices())
  await waitFor(() => expect(hook.result.current.loading).toBe(false))
  return hook
}

describe("useDevices", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse([pixel])))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("loads devices on mount", async () => {
    const { result } = await renderLoaded()

    expect(fetch).toHaveBeenCalledWith("/api/devices")
    expect(result.current.devices).toEqual([pixel])
    expect(result.current.error).toBeNull()
  })

  it("surfaces and logs a failed list request", async () => {
    const errorLog = captureErrorLogs()
    vi.mocked(fetch).mockResolvedValue(jsonResponse(null, false, 500))

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Failed to fetch devices")
    expect(result.current.devices).toEqual([])
    expect(errorLog).toHaveBeenCalledWith(
      "[useDevices] Failed to fetch devices",
      expect.objectContaining({ endpoint: "/api/devices", status: 500 })
    )
  })

  it("falls back to a generic message for non-Error rejections", async () => {
    captureErrorLogs()
    vi.mocked(fetch).mockRejectedValue("boom")

    const { result } = await renderLoaded()

    expect(result.current.error).toBe("Unknown error")
  })

  it("creates a device and appends it", async () => {
    const { result } = await renderLoaded()
    const created = { ...pixel, id: 8, model: "iPhone 15", customer_id: null }
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(created))

    await act(async () => {
      await result.current.createDevice(payload)
    })

    expect(fetch).toHaveBeenLastCalledWith("/api/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    expect(result.current.devices.map((d) => d.id)).toEqual([7, 8])
  })

  it("throws on a failed create", async () => {
    const errorLog = captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 400))

    await expect(result.current.createDevice(payload)).rejects.toThrow("Failed to create device")
    expect(result.current.devices).toEqual([pixel])
    expect(errorLog).toHaveBeenCalledWith(
      "[useDevices] Failed to create device",
      expect.objectContaining({ status: 400 })
    )
  })

  it("updates a device in place", async () => {
    const { result } = await renderLoaded()
    const updated = { ...pixel, status: "LOST" as const }
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(updated))

    await act(async () => {
      await result.current.updateDevice(7, { ...payload, status: "LOST" })
    })

    expect(fetch).toHaveBeenLastCalledWith(
      "/api/devices/7",
      expect.objectContaining({ method: "PUT" })
    )
    expect(result.current.devices).toEqual([updated])
  })

  it("throws on a failed update", async () => {
    const errorLog = captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 404))

    await expect(result.current.updateDevice(7, payload)).rejects.toThrow("Failed to update device")
    expect(errorLog).toHaveBeenCalledWith(
      "[useDevices] Failed to update device",
      expect.objectContaining({ deviceId: 7, status: 404 })
    )
  })

  it("deletes a device", async () => {
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null))

    await act(async () => {
      await result.current.deleteDevice(7)
    })

    expect(fetch).toHaveBeenLastCalledWith("/api/devices/7", { method: "DELETE" })
    expect(result.current.devices).toEqual([])
  })

  it("throws on a failed delete and keeps the device", async () => {
    captureErrorLogs()
    const { result } = await renderLoaded()
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, false, 500))

    await expect(result.current.deleteDevice(7)).rejects.toThrow("Failed to delete device")
    expect(result.current.devices).toEqual([pixel])
  })
})
