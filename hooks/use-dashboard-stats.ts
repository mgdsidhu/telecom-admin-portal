"use client"

import { useState, useEffect, useCallback } from "react"
import { apiError } from "@/lib/api-error"
import { createLogger } from "@/lib/logger"

const log = createLogger("useDashboardStats")

const ENDPOINTS = [
  "/api/dashboard/stats",
  "/api/dashboard/customers-by-plan",
  "/api/dashboard/devices-by-status",
  "/api/dashboard/tickets-by-status",
  "/api/dashboard/revenue-by-plan",
] as const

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
    let endpoint = "/api/dashboard"
    let status: number | undefined
    try {
      setLoading(true)
      log.debug({ endpoint }, "Fetching dashboard stats")
      const responses = await Promise.all(ENDPOINTS.map((url) => fetch(url)))

      const failed = responses.findIndex((res) => !res.ok)
      if (failed >= 0) {
        endpoint = ENDPOINTS[failed]
        status = responses[failed].status
        throw await apiError(responses[failed], "Failed to fetch dashboard data")
      }

      const [statsData, customersPlan, devicesStatus, ticketsStatus, revenue] = await Promise.all(
        responses.map((res) => res.json())
      )
      setStats(statsData)
      setCustomersByPlan(customersPlan)
      setDevicesByStatus(devicesStatus)
      setTicketsByStatus(ticketsStatus)
      setRevenueByPlan(revenue)
      setError(null)
      log.debug({}, "Dashboard stats fetched")
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error"
      log.error({ endpoint, status, error: message }, "Failed to fetch dashboard stats")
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
