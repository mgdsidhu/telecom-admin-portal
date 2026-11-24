"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { createLogger } from "@/lib/logger"

const log = createLogger("useUsage")

export interface UsageRecord {
  id: number
  customer_id: number
  customer_name: string
  type: "CALL" | "DATA" | "SMS"
  quantity: number
  cost: number
  recorded_at: string | null
}

export interface UsageFilters {
  type?: "CALL" | "DATA" | "SMS" | null
  customerId?: number | null
  dateFrom?: string | null
  dateTo?: string | null
}

interface PagedResponse {
  content: UsageRecord[]
  page: number
  totalPages: number
  totalElements: number
  hasNext: boolean
}

export function useUsage(filters: UsageFilters = {}) {
  const [records, setRecords] = useState<UsageRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasNext, setHasNext] = useState(false)
  const [totalElements, setTotalElements] = useState(0)
  const pageRef = useRef(0)

  const buildUrl = useCallback(
    (pageNum: number) => {
      const params = new URLSearchParams()
      params.set("page", pageNum.toString())
      params.set("size", "50")
      if (filters.type) params.set("type", filters.type)
      if (filters.customerId) params.set("customerId", filters.customerId.toString())
      if (filters.dateFrom) params.set("dateFrom", filters.dateFrom)
      if (filters.dateTo) params.set("dateTo", filters.dateTo)
      return `/api/usage?${params.toString()}`
    },
    [filters.type, filters.customerId, filters.dateFrom, filters.dateTo]
  )

  const fetchRecords = useCallback(
    async (reset = true) => {
      let url: string | undefined
      let status: number | undefined
      try {
        if (reset) {
          setLoading(true)
          pageRef.current = 0
        } else {
          setLoadingMore(true)
          pageRef.current += 1
        }

        url = buildUrl(pageRef.current)
        log.debug({ endpoint: url, page: pageRef.current }, "Fetching usage records")
        const res = await fetch(url)
        status = res.status
        if (!res.ok) throw new Error("Failed to fetch usage records")
        const data: PagedResponse = await res.json()

        if (reset) {
          setRecords(data.content || [])
        } else {
          setRecords((prev) => [...prev, ...(data.content || [])])
        }

        setHasNext(data.hasNext ?? false)
        setTotalElements(data.totalElements ?? 0)
        setError(null)
        log.debug(
          { count: data.content?.length, totalElements: data.totalElements },
          "Usage records fetched"
        )
      } catch (e) {
        const message = e instanceof Error ? e.message : "Unknown error"
        log.error({ endpoint: url, status, error: message }, "Failed to fetch usage records")
        setError(message)
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [buildUrl]
  )

  const loadMore = useCallback(() => {
    if (!loadingMore && hasNext) {
      fetchRecords(false)
    }
  }, [fetchRecords, loadingMore, hasNext])

  useEffect(() => {
    fetchRecords(true)
  }, [fetchRecords])

  return {
    records,
    loading,
    loadingMore,
    error,
    hasNext,
    totalElements,
    loadMore,
    refresh: () => fetchRecords(true),
  }
}
