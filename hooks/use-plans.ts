"use client"

import { useState, useEffect, useCallback } from "react"
import { apiError } from "@/lib/api-error"
import { createLogger } from "@/lib/logger"

const log = createLogger("usePlans")
const ENDPOINT = "/api/plans"

export interface Plan {
  id: number
  name: string
  monthly_price: number
  data_limit_gb: number | null
  minutes_limit: number | null
  sms_limit: number | null
  is_active: boolean
}

export interface PlanCreate {
  name: string
  monthlyPrice: number
  dataLimitGb?: number | null
  minutesLimit?: number | null
  smsLimit?: number | null
}

export interface PlanUpdate extends PlanCreate {
  isActive?: boolean
}

export function usePlans() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPlans = useCallback(async () => {
    let status: number | undefined
    try {
      setLoading(true)
      log.debug({ endpoint: ENDPOINT }, "Fetching plans")
      const res = await fetch(ENDPOINT)
      status = res.status
      if (!res.ok) throw new Error("Failed to fetch plans")
      const data: Plan[] = await res.json()
      setPlans(data)
      setError(null)
      log.debug({ endpoint: ENDPOINT, count: data.length }, "Plans fetched")
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error"
      log.error({ endpoint: ENDPOINT, status, error: message }, "Failed to fetch plans")
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [])

  const createPlan = useCallback(async (plan: PlanCreate) => {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    })
    if (!res.ok) {
      log.error({ endpoint: ENDPOINT, status: res.status }, "Failed to create plan")
      throw await apiError(res, "Failed to create plan")
    }
    const newPlan = await res.json()
    log.info({ planId: newPlan.id }, "Plan created")
    setPlans((prev) => [...prev, newPlan])
    return newPlan
  }, [])

  const updatePlan = useCallback(async (id: number, plan: PlanUpdate) => {
    const res = await fetch(`${ENDPOINT}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    })
    if (!res.ok) {
      log.error({ planId: id, status: res.status }, "Failed to update plan")
      throw await apiError(res, "Failed to update plan")
    }
    const updated = await res.json()
    log.info({ planId: id }, "Plan updated")
    setPlans((prev) => prev.map((p) => (p.id === id ? updated : p)))
    return updated
  }, [])

  const deletePlan = useCallback(async (id: number) => {
    const res = await fetch(`${ENDPOINT}/${id}`, {
      method: "DELETE",
    })
    if (!res.ok) {
      log.error({ planId: id, status: res.status }, "Failed to delete plan")
      throw await apiError(res, "Failed to delete plan")
    }
    log.info({ planId: id }, "Plan deleted")
    setPlans((prev) => prev.filter((p) => p.id !== id))
  }, [])

  useEffect(() => {
    fetchPlans()
  }, [fetchPlans])

  return {
    plans,
    loading,
    error,
    fetchPlans,
    createPlan,
    updatePlan,
    deletePlan,
  }
}
