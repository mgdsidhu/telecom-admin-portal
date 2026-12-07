"use client"

import { useState, useEffect, useCallback } from "react"
import { apiError } from "@/lib/api-error"
import { createLogger } from "@/lib/logger"

const log = createLogger("useDevices")
const ENDPOINT = "/api/devices"

export interface Device {
  id: number
  imei: string
  model: string
  sim_number: string
  customer_id: number | null
  customer_name: string | null
  status: "AVAILABLE" | "ASSIGNED" | "LOST" | "DAMAGED"
  assigned_at: string | null
  created_at: string | null
}

export interface DeviceCreate {
  imei: string
  model: string
  simNumber: string
  customerId?: number | null
}

export interface DeviceUpdate extends DeviceCreate {
  status?: Device["status"]
}

export function useDevices() {
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchDevices = useCallback(async () => {
    let status: number | undefined
    try {
      setLoading(true)
      log.debug({ endpoint: ENDPOINT }, "Fetching devices")
      const res = await fetch(ENDPOINT)
      status = res.status
      if (!res.ok) throw new Error("Failed to fetch devices")
      const data: Device[] = await res.json()
      setDevices(data)
      setError(null)
      log.debug({ endpoint: ENDPOINT, count: data.length }, "Devices fetched")
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error"
      log.error({ endpoint: ENDPOINT, status, error: message }, "Failed to fetch devices")
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [])

  const createDevice = useCallback(async (device: DeviceCreate) => {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(device),
    })
    if (!res.ok) {
      log.error({ endpoint: ENDPOINT, status: res.status }, "Failed to create device")
      throw await apiError(res, "Failed to create device")
    }
    const newDevice = await res.json()
    log.info({ deviceId: newDevice.id }, "Device created")
    setDevices((prev) => [...prev, newDevice])
    return newDevice
  }, [])

  const updateDevice = useCallback(async (id: number, device: DeviceUpdate) => {
    const res = await fetch(`${ENDPOINT}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(device),
    })
    if (!res.ok) {
      log.error({ deviceId: id, status: res.status }, "Failed to update device")
      throw await apiError(res, "Failed to update device")
    }
    const updated = await res.json()
    log.info({ deviceId: id }, "Device updated")
    setDevices((prev) => prev.map((d) => (d.id === id ? updated : d)))
    return updated
  }, [])

  const deleteDevice = useCallback(async (id: number) => {
    const res = await fetch(`${ENDPOINT}/${id}`, {
      method: "DELETE",
    })
    if (!res.ok) {
      log.error({ deviceId: id, status: res.status }, "Failed to delete device")
      throw await apiError(res, "Failed to delete device")
    }
    log.info({ deviceId: id }, "Device deleted")
    setDevices((prev) => prev.filter((d) => d.id !== id))
  }, [])

  useEffect(() => {
    fetchDevices()
  }, [fetchDevices])

  return {
    devices,
    loading,
    error,
    fetchDevices,
    createDevice,
    updateDevice,
    deleteDevice,
  }
}
