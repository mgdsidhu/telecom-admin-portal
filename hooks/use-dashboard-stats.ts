"use client"

import { useState, useEffect, useCallback } from "react"
import { createLogger } from "@/lib/logger"

const log = createLogger("useDashboardStats")

export interface DashboardStats {
  active_customers: number
  monthly_revenue: number
  open_tickets: number
  devices_in_use: number
}

export interface ChartData {
  name: string
  value: number
}

export interface RevenueData {
  name: string
  revenue: number
}

export function useDashboardStats() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [customersByPlan, setCustomersByPlan] = useState<ChartData[]>([])
  const [devicesByStatus, setDevicesByStatus] = useState<ChartData[]>([])
  const [ticketsByStatus, setTicketsByStatus] = useState<ChartData[]>([])
  const [revenueByPlan, setRevenueByPlan] = useState<RevenueData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = useCallback(async () => {
    let status: number | undefined
    try {
      setLoading(true)
      log.debug({ endpoint: "/api/dashboard" }, "Fetching dashboard stats")
      const [statsRes, customersPlanRes, devicesStatusRes, ticketsStatusRes, revenueRes] =
        await Promise.all([
          fetch("/api/dashboard/stats"),
          fetch("/api/dashboard/customers-by-plan"),
          fetch("/api/dashboard/devices-by-status"),
          fetch("/api/dashboard/tickets-by-status"),
          fetch("/api/dashboard/revenue-by-plan"),
        ])

      status = statsRes.status
      if (!statsRes.ok) throw new Error("Failed to fetch stats")

      setStats(await statsRes.json())
      setCustomersByPlan(await customersPlanRes.json())
      setDevicesByStatus(await devicesStatusRes.json())
      setTicketsByStatus(await ticketsStatusRes.json())
      setRevenueByPlan(await revenueRes.json())
      setError(null)
      log.debug({}, "Dashboard stats fetched")
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error"
      log.error(
        { endpoint: "/api/dashboard", status, error: message },
        "Failed to fetch dashboard stats"
      )
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  return {
    stats,
    customersByPlan,
    devicesByStatus,
    ticketsByStatus,
    revenueByPlan,
    loading,
    error,
    fetchStats,
  }
}
