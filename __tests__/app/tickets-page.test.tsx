import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import TicketsPage from "@/app/tickets/page"
import { useTickets, type Ticket } from "@/hooks/use-tickets"

vi.mock("next/navigation", () => ({ usePathname: () => "/tickets" }))
// Polls /api/health on an interval; covered by its own test.
vi.mock("@/components/health-status", () => ({ HealthStatus: () => null }))
vi.mock("@/hooks/use-tickets", () => ({ useTickets: vi.fn() }))

const outage: Ticket = {
  id: 3,
  customer_id: 8,
  customer_name: "Ada Lovelace",
  subject: "No signal downtown",
  description: null,
  priority: "HIGH",
  status: "OPEN",
  created_at: null,
  resolved_at: null,
}

function mockTickets(overrides: Partial<ReturnType<typeof useTickets>> = {}) {
  const value = {
    tickets: [outage],
    loading: false,
    loadingMore: false,
    error: null,
    hasNext: false,
    totalElements: 1250,
    loadMore: vi.fn(),
    refresh: vi.fn(),
    createTicket: vi.fn().mockResolvedValue(outage),
    updateTicket: vi.fn().mockResolvedValue(outage),
    deleteTicket: vi.fn().mockResolvedValue(undefined),
  }
  vi.mocked(useTickets).mockReturnValue({ ...value, ...overrides })
  return value
}

function lastFilters() {
  return vi.mocked(useTickets).mock.lastCall?.[0]
}

async function choose(label: string, option: string) {
  fireEvent.keyDown(screen.getByLabelText(label), { key: "Enter" })
  fireEvent.click(await screen.findByRole("option", { name: option }))
}

describe("TicketsPage", () => {
  it("renders tickets with a loaded/total count and end-of-results marker", () => {
    mockTickets()
    render(<TicketsPage />)

    expect(screen.getByText(`1 of ${(1250).toLocaleString()} tickets`)).toBeInTheDocument()
    expect(within(screen.getByRole("table")).getByText("No signal downtown")).toBeInTheDocument()
    expect(screen.getByText("End of results")).toBeInTheDocument()
  })

  it("shows loading, loading-more, and error states", () => {
    mockTickets({ loading: true })
    const { rerender } = render(<TicketsPage />)
    expect(screen.getAllByText("Loading...").length).toBeGreaterThan(0)

    mockTickets({ loadingMore: true, hasNext: true })
    rerender(<TicketsPage />)
    expect(screen.getByText("Loading more...")).toBeInTheDocument()
    expect(screen.queryByText("End of results")).not.toBeInTheDocument()

    mockTickets({ error: "Failed to fetch tickets" })
    rerender(<TicketsPage />)
    expect(screen.getByText("Failed to fetch tickets")).toBeInTheDocument()
  })

  it("passes priority, status, and customer filters to the hook and clears them", async () => {
    mockTickets()
    render(<TicketsPage />)
    expect(lastFilters()).toEqual({})
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument()

    await choose("Priority", "Urgent")
    await choose("Status", "In Progress")
    fireEvent.change(screen.getByLabelText("Customer ID"), { target: { value: "42" } })

    expect(lastFilters()).toEqual({ priority: "URGENT", status: "IN_PROGRESS", customerId: 42 })

    await choose("Priority", "All")
    fireEvent.change(screen.getByLabelText("Customer ID"), { target: { value: "" } })
    expect(lastFilters()).toEqual({ priority: null, status: "IN_PROGRESS", customerId: null })

    fireEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(lastFilters()).toEqual({})
  })

  it("loads more when the table is scrolled near the bottom", () => {
    const hook = mockTickets({ hasNext: true })
    render(<TicketsPage />)

    const area = screen.getByRole("table").closest("[data-slot=table-scroll-area]") as HTMLElement
    Object.defineProperties(area, {
      scrollHeight: { value: 1000 },
      clientHeight: { value: 500 },
      scrollTop: { value: 450 },
    })
    fireEvent.scroll(area)

    expect(hook.loadMore).toHaveBeenCalled()
  })

  it("creates a ticket", async () => {
    const hook = mockTickets()
    render(<TicketsPage />)

    fireEvent.click(screen.getByRole("button", { name: "Create Ticket" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Customer ID"), { target: { value: "8" } })
    fireEvent.change(within(dialog).getByLabelText("Subject"), { target: { value: "Help" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Create Ticket" }))

    await waitFor(() => expect(hook.createTicket).toHaveBeenCalled())
    expect(hook.createTicket.mock.calls[0][0]).toMatchObject({ customerId: 8, subject: "Help" })
  })

  it("edits a ticket", async () => {
    const hook = mockTickets()
    render(<TicketsPage />)

    fireEvent.click(within(screen.getAllByRole("row")[1]).getAllByRole("button")[0])
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(hook.updateTicket).toHaveBeenCalled())
    expect(hook.updateTicket.mock.calls[0][0]).toBe(3)
  })

  it("confirms before deleting a ticket", async () => {
    const hook = mockTickets()
    render(<TicketsPage />)

    fireEvent.click(within(screen.getAllByRole("row")[1]).getAllByRole("button")[1])
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent('"No signal downtown"')
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(hook.deleteTicket).toHaveBeenCalledWith(3))
  })
})
