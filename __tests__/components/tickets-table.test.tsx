import { render, screen, fireEvent, within } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { TicketsTable } from "@/components/tickets-table"
import type { Ticket } from "@/hooks/use-tickets"

const tickets: Ticket[] = [
  {
    id: 10,
    customer_id: 3,
    customer_name: "Ada Lovelace",
    subject: "Roaming charges look wrong on my last two invoices",
    description: null,
    priority: "URGENT",
    status: "IN_PROGRESS",
    created_at: "2026-03-04T12:00:00Z",
    resolved_at: null,
  },
  {
    id: 11,
    customer_id: 4,
    customer_name: "Grace Hopper",
    subject: "SIM swap",
    description: "Lost phone",
    priority: "LOW",
    status: "CLOSED",
    created_at: null,
    resolved_at: null,
  },
]

function renderTable() {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(<TicketsTable tickets={tickets} onEdit={onEdit} onDelete={onDelete} />)
  return { onEdit, onDelete }
}

describe("TicketsTable", () => {
  it("renders the expected column headers", () => {
    renderTable()

    const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent)
    expect(headers).toEqual([
      "ID",
      "Customer",
      "Subject",
      "Priority",
      "Status",
      "Created",
      "Actions",
    ])
  })

  it("humanizes the status and shows the priority badge", () => {
    renderTable()

    expect(screen.getByText("IN PROGRESS")).toBeInTheDocument()
    expect(screen.getByText("URGENT")).toBeInTheDocument()
    expect(screen.getByText("CLOSED")).toBeInTheDocument()
  })

  it("exposes the full subject as a tooltip for truncated cells", () => {
    renderTable()

    const subject = screen.getByText(tickets[0].subject)
    expect(subject).toHaveAttribute("title", tickets[0].subject)
  })

  it("formats the created date and falls back to a dash", () => {
    renderTable()

    const [, first, second] = screen.getAllByRole("row")
    expect(
      within(first).getByText(new Date("2026-03-04T12:00:00Z").toLocaleDateString())
    ).toBeInTheDocument()
    expect(within(second).getByText("-")).toBeInTheDocument()
  })

  it("calls onEdit and onDelete with the clicked row's ticket", () => {
    const { onEdit, onDelete } = renderTable()

    fireEvent.click(screen.getByRole("button", { name: `Edit ticket ${tickets[0].id}` }))
    fireEvent.click(screen.getByRole("button", { name: `Delete ticket ${tickets[0].id}` }))

    expect(onEdit).toHaveBeenCalledWith(tickets[0])
    expect(onDelete).toHaveBeenCalledWith(tickets[0])
  })
})
