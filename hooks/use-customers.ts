"use client"

import { useState, useEffect, useCallback } from "react"
import { apiError } from "@/lib/api-error"
import { createLogger } from "@/lib/logger"

const log = createLogger("useCustomers")
const ENDPOINT = "/api/customers"

export interface Customer {
  id: number
  first_name: string
  last_name: string
  email: string
  phone: string
  plan_id: number | null
  plan_name: string | null
  status: "ACTIVE" | "SUSPENDED" | "CANCELLED"
  balance: number
  activated_at: string | null
  created_at: string | null
}

export interface CustomerCreate {
  firstName: string
  lastName: string
  email: string
  phone: string
  planId: number
  balance?: number
}

export interface CustomerUpdate extends CustomerCreate {
  status?: Customer["status"]
}

export function useCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCustomers = useCallback(async () => {
    let status: number | undefined
    try {
      setLoading(true)
      log.debug({ endpoint: ENDPOINT }, "Fetching customers")
      const res = await fetch(ENDPOINT)
      status = res.status
      if (!res.ok) throw new Error("Failed to fetch customers")
      const data: Customer[] = await res.json()
      setCustomers(data)
      setError(null)
      log.debug({ endpoint: ENDPOINT, count: data.length }, "Customers fetched")
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error"
      log.error({ endpoint: ENDPOINT, status, error: message }, "Failed to fetch customers")
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [])

  const createCustomer = useCallback(async (customer: CustomerCreate) => {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(customer),
    })
    if (!res.ok) {
      log.error({ endpoint: ENDPOINT, status: res.status }, "Failed to create customer")
      throw await apiError(res, "Failed to create customer")
    }
    const newCustomer = await res.json()
    log.info({ customerId: newCustomer.id }, "Customer created")
    setCustomers((prev) => [...prev, newCustomer])
    return newCustomer
  }, [])

  const updateCustomer = useCallback(async (id: number, customer: CustomerUpdate) => {
    const res = await fetch(`${ENDPOINT}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(customer),
    })
    if (!res.ok) {
      log.error({ customerId: id, status: res.status }, "Failed to update customer")
      throw await apiError(res, "Failed to update customer")
    }
    const updated = await res.json()
    log.info({ customerId: id }, "Customer updated")
    setCustomers((prev) => prev.map((c) => (c.id === id ? updated : c)))
    return updated
  }, [])

  const deleteCustomer = useCallback(async (id: number) => {
    const res = await fetch(`${ENDPOINT}/${id}`, {
      method: "DELETE",
    })
    if (!res.ok) {
      log.error({ customerId: id, status: res.status }, "Failed to delete customer")
      throw await apiError(res, "Failed to delete customer")
    }
    log.info({ customerId: id }, "Customer deleted")
    setCustomers((prev) => prev.filter((c) => c.id !== id))
  }, [])

  useEffect(() => {
    fetchCustomers()
  }, [fetchCustomers])

  return {
    customers,
    loading,
    error,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
  }
}
