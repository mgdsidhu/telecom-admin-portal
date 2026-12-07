import { test, expect } from "@playwright/test"

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8080"

interface ApiCustomer {
  status: string
  plan_name: string | null
}

interface ApiPlan {
  name: string
  monthly_price: number
}

/**
 * Cross-checks the dashboard aggregates against the raw customer and plan lists.
 * The seeded database contains suspended and cancelled subscribers, so any
 * aggregation that forgets to filter on ACTIVE shows up here as a mismatch.
 *
 * Other specs (api-contract) create and delete customers in parallel, so each check reads a
 * fresh snapshot until the aggregate and the list agree instead of failing on a race.
 */
const consistently = { timeout: 15_000 }
test.describe("Dashboard revenue aggregates", () => {
  test("monthly revenue counts only active subscribers", async ({ request }) => {
    await expect(async () => {
      const [statsRes, customersRes, plansRes] = await Promise.all([
        request.get(`${backendUrl}/api/dashboard/stats`),
        request.get(`${backendUrl}/api/customers`),
        request.get(`${backendUrl}/api/plans`),
      ])
      expect(statsRes.ok()).toBeTruthy()
      expect(customersRes.ok()).toBeTruthy()
      expect(plansRes.ok()).toBeTruthy()

      const stats = await statsRes.json()
      const customers: ApiCustomer[] = await customersRes.json()
      const plans: ApiPlan[] = await plansRes.json()

      const priceByPlan = new Map(plans.map((p) => [p.name, p.monthly_price]))
      const expected = customers
        .filter((c) => c.status === "ACTIVE" && c.plan_name !== null)
        .reduce((sum, c) => sum + (priceByPlan.get(c.plan_name as string) ?? 0), 0)

      expect(Number(stats.monthly_revenue)).toBeCloseTo(expected, 2)
    }).toPass(consistently)
  })

  test("active customer count matches the customer list", async ({ request }) => {
    await expect(async () => {
      const [statsRes, customersRes] = await Promise.all([
        request.get(`${backendUrl}/api/dashboard/stats`),
        request.get(`${backendUrl}/api/customers`),
      ])

      const stats = await statsRes.json()
      const customers: ApiCustomer[] = await customersRes.json()
      const activeCount = customers.filter((c) => c.status === "ACTIVE").length

      expect(stats.active_customers).toBe(activeCount)
    }).toPass(consistently)
  })

  test("revenue by plan excludes plans with no active subscribers", async ({ request }) => {
    await expect(async () => {
      const [revenueRes, customersRes] = await Promise.all([
        request.get(`${backendUrl}/api/dashboard/revenue-by-plan`),
        request.get(`${backendUrl}/api/customers`),
      ])

      const revenue: { name: string; revenue: number }[] = await revenueRes.json()
      const customers: ApiCustomer[] = await customersRes.json()
      const plansWithActive = new Set(
        customers.filter((c) => c.status === "ACTIVE").map((c) => c.plan_name)
      )

      for (const row of revenue) {
        expect(plansWithActive.has(row.name), row.name).toBeTruthy()
      }
    }).toPass(consistently)
  })
})
