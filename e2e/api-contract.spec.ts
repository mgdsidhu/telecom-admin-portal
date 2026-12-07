import { test, expect, type APIRequestContext } from "@playwright/test"
import type { Customer, CustomerCreate, CustomerUpdate } from "@/hooks/use-customers"
import type { Device, DeviceCreate, DeviceUpdate } from "@/hooks/use-devices"
import type { Plan, PlanCreate, PlanUpdate } from "@/hooks/use-plans"
import type { Ticket, TicketCreate, TicketUpdate } from "@/hooks/use-tickets"
import type { UsageRecord } from "@/hooks/use-usage"
import type { ChartData, DashboardStats, RevenueData } from "@/hooks/use-dashboard-stats"

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8080"

/**
 * The frontend types in hooks/ are hand-written. `fields<T>()` only compiles when the
 * listed keys are exactly the keys of T, so `pnpm lint` (tsc) fails if a type changes
 * without this spec, and this spec fails if the API stops matching the type.
 */
function fields<T>(shape: Record<keyof T, true>): string[] {
  return Object.keys(shape).sort()
}

const contracts = {
  customer: fields<Customer>({
    id: true,
    first_name: true,
    last_name: true,
    email: true,
    phone: true,
    plan_id: true,
    plan_name: true,
    status: true,
    balance: true,
    activated_at: true,
    created_at: true,
  }),
  plan: fields<Plan>({
    id: true,
    name: true,
    monthly_price: true,
    data_limit_gb: true,
    minutes_limit: true,
    sms_limit: true,
    is_active: true,
  }),
  device: fields<Device>({
    id: true,
    imei: true,
    model: true,
    sim_number: true,
    customer_id: true,
    customer_name: true,
    status: true,
    assigned_at: true,
    created_at: true,
  }),
  ticket: fields<Ticket>({
    id: true,
    customer_id: true,
    customer_name: true,
    subject: true,
    description: true,
    priority: true,
    status: true,
    created_at: true,
    resolved_at: true,
  }),
  usage: fields<UsageRecord>({
    id: true,
    customer_id: true,
    customer_name: true,
    type: true,
    quantity: true,
    cost: true,
    recorded_at: true,
  }),
  stats: fields<DashboardStats>({
    active_customers: true,
    monthly_revenue: true,
    open_tickets: true,
    devices_in_use: true,
  }),
  chart: fields<ChartData>({ name: true, value: true }),
  revenue: fields<RevenueData>({ name: true, revenue: true }),
  page: ["content", "hasNext", "page", "totalElements", "totalPages"],
}

const keysOf = (value: object) => Object.keys(value).sort()

async function getJson(request: APIRequestContext, path: string) {
  const response = await request.get(`${backendUrl}${path}`)
  expect(response.status(), `GET ${path}`).toBe(200)
  return response.json()
}

async function send(
  request: APIRequestContext,
  method: "POST" | "PUT",
  path: string,
  data: object
) {
  const response = await request.fetch(`${backendUrl}${path}`, { method, data })
  expect(response.ok(), `${method} ${path} -> ${response.status()} ${await response.text()}`).toBe(
    true
  )
  return response.json()
}

async function remove(request: APIRequestContext, path: string) {
  const response = await request.delete(`${backendUrl}${path}`)
  expect(response.ok(), `DELETE ${path}`).toBe(true)
}

test.describe("API contract with frontend types", () => {
  test("list endpoints return the fields the frontend types declare", async ({ request }) => {
    const lists = [
      ["/api/customers", contracts.customer],
      ["/api/plans", contracts.plan],
      ["/api/devices", contracts.device],
    ] as const
    for (const [path, expected] of lists) {
      const rows: object[] = await getJson(request, path)
      expect(rows.length, path).toBeGreaterThan(0)
      expect(keysOf(rows[0]), path).toEqual(expected)
    }

    const paged = [
      ["/api/tickets?page=0&size=5", contracts.ticket],
      ["/api/usage?page=0&size=5", contracts.usage],
    ] as const
    for (const [path, expected] of paged) {
      const page = await getJson(request, path)
      expect(keysOf(page), path).toEqual(expect.arrayContaining(contracts.page))
      expect(page.content.length, path).toBeGreaterThan(0)
      expect(keysOf(page.content[0]), path).toEqual(expected)
    }
  })

  test("dashboard endpoints return the fields the frontend types declare", async ({ request }) => {
    expect(keysOf(await getJson(request, "/api/dashboard/stats"))).toEqual(contracts.stats)

    for (const path of [
      "/api/dashboard/customers-by-plan",
      "/api/dashboard/devices-by-status",
      "/api/dashboard/tickets-by-status",
    ]) {
      const rows: object[] = await getJson(request, path)
      expect(rows.length, path).toBeGreaterThan(0)
      expect(keysOf(rows[0]), path).toEqual(contracts.chart)
    }

    const revenue: object[] = await getJson(request, "/api/dashboard/revenue-by-plan")
    expect(revenue.length).toBeGreaterThan(0)
    expect(keysOf(revenue[0])).toEqual(contracts.revenue)
  })

  test("write endpoints accept the payloads the frontend sends", async ({ request }) => {
    const suffix = Date.now().toString().slice(-9)
    const created: string[] = []

    try {
      const planCreate: PlanCreate = {
        name: `Contract Plan ${suffix}`,
        monthlyPrice: 12.5,
        dataLimitGb: 2,
        minutesLimit: null,
        smsLimit: 100,
      }
      const plan: Plan = await send(request, "POST", "/api/plans", planCreate)
      created.push(`/api/plans/${plan.id}`)
      expect(keysOf(plan)).toEqual(contracts.plan)
      expect(plan).toMatchObject({
        name: planCreate.name,
        monthly_price: 12.5,
        data_limit_gb: 2,
        minutes_limit: null,
        sms_limit: 100,
        is_active: true,
      })

      const planUpdate: PlanUpdate = { ...planCreate, monthlyPrice: 15, isActive: false }
      const updatedPlan: Plan = await send(request, "PUT", `/api/plans/${plan.id}`, planUpdate)
      expect(updatedPlan).toMatchObject({
        name: planCreate.name,
        monthly_price: 15,
        data_limit_gb: 2,
        minutes_limit: null,
        sms_limit: 100,
        is_active: false,
      })

      const customerCreate: CustomerCreate = {
        firstName: "Contract",
        lastName: "Test",
        email: `contract-${suffix}@example.com`,
        phone: "555-0100",
        planId: plan.id,
        balance: 10,
      }
      const customer: Customer = await send(request, "POST", "/api/customers", customerCreate)
      created.push(`/api/customers/${customer.id}`)
      expect(keysOf(customer)).toEqual(contracts.customer)
      expect(customer).toMatchObject({
        first_name: "Contract",
        last_name: "Test",
        email: customerCreate.email,
        phone: "555-0100",
        plan_id: plan.id,
        balance: 10,
      })

      const customerUpdate: CustomerUpdate = { ...customerCreate, status: "SUSPENDED" }
      const updatedCustomer: Customer = await send(
        request,
        "PUT",
        `/api/customers/${customer.id}`,
        customerUpdate
      )
      expect(updatedCustomer).toMatchObject({
        email: customerCreate.email,
        plan_id: plan.id,
        balance: 10,
        status: "SUSPENDED",
      })

      const deviceCreate: DeviceCreate = {
        imei: `35${suffix}0000`.slice(0, 15),
        model: "Contract Phone",
        simNumber: `8901${suffix}0000000`.slice(0, 20),
        customerId: customer.id,
      }
      const device: Device = await send(request, "POST", "/api/devices", deviceCreate)
      created.push(`/api/devices/${device.id}`)
      expect(keysOf(device)).toEqual(contracts.device)
      expect(device).toMatchObject({
        imei: deviceCreate.imei,
        model: "Contract Phone",
        sim_number: deviceCreate.simNumber,
        customer_id: customer.id,
      })

      const deviceUpdate: DeviceUpdate = { ...deviceCreate, customerId: null, status: "AVAILABLE" }
      const updatedDevice: Device = await send(
        request,
        "PUT",
        `/api/devices/${device.id}`,
        deviceUpdate
      )
      expect(updatedDevice).toMatchObject({
        imei: deviceCreate.imei,
        customer_id: null,
        status: "AVAILABLE",
      })

      const ticketCreate: TicketCreate = {
        customerId: customer.id,
        subject: "Contract test ticket",
        description: "Created by e2e/api-contract.spec.ts",
        priority: "LOW",
      }
      const ticket: Ticket = await send(request, "POST", "/api/tickets", ticketCreate)
      created.push(`/api/tickets/${ticket.id}`)
      expect(keysOf(ticket)).toEqual(contracts.ticket)
      expect(ticket).toMatchObject({
        customer_id: customer.id,
        subject: ticketCreate.subject,
        description: ticketCreate.description,
        priority: "LOW",
        status: "OPEN",
        resolved_at: null,
      })

      const ticketUpdate: TicketUpdate = {
        customerId: customer.id,
        subject: ticketCreate.subject,
        description: ticketCreate.description,
        priority: "HIGH",
        status: "RESOLVED",
      }
      const updatedTicket: Ticket = await send(
        request,
        "PUT",
        `/api/tickets/${ticket.id}`,
        ticketUpdate
      )
      expect(updatedTicket).toMatchObject({
        description: ticketCreate.description,
        priority: "HIGH",
        status: "RESOLVED",
      })
      expect(updatedTicket.resolved_at).not.toBeNull()
    } finally {
      // Children first so foreign keys never block cleanup.
      for (const path of created.reverse()) {
        await remove(request, path)
      }
    }
  })
})
