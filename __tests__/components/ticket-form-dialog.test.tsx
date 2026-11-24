import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { TicketFormDialog } from "@/components/ticket-form-dialog"
import type { Ticket } from "@/hooks/use-tickets"

const outage: Ticket = {
  id: 11,
  customer_id: 3,
  customer_name: "Ada Lovelace",
  subject: "No signal",
  description: "Since Monday",
  priority: "HIGH",
  status: "OPEN",
  created_at: null,
  resolved_at: null,
}

function renderDialog(
  ticket: Ticket | null = null,
  onSubmit = vi.fn().mockResolvedValue(undefined)
) {
  const onOpenChange = vi.fn()
  render(<TicketFormDialog open onOpenChange={onOpenChange} ticket={ticket} onSubmit={onSubmit} />)
  return { onSubmit, onOpenChange }
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe("TicketFormDialog", () => {
  it("requires customer and subject when creating", () => {
    renderDialog()

    expect(screen.getByRole("heading", { name: "Create Ticket" })).toBeInTheDocument()
    expect(screen.getByLabelText("Customer ID")).toBeRequired()
    expect(screen.getByLabelText("Subject")).toBeRequired()
    expect(screen.getByLabelText("Description")).not.toBeRequired()
    const selects = document.querySelectorAll("select")
    expect(selects).toHaveLength(1)
    expect(selects[0]).toHaveValue("MEDIUM")
  })

  it("does not submit while required fields are empty", () => {
    const { onSubmit } = renderDialog()

    fireEvent.click(screen.getByRole("button", { name: "Create Ticket" }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("submits a create payload and omits an empty description", async () => {
    const { onSubmit, onOpenChange } = renderDialog()

    type("Customer ID", "3")
    type("Subject", "Billing question")
    fireEvent.change(document.querySelector("select") as HTMLSelectElement, {
      target: { value: "URGENT" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Create Ticket" }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onSubmit).toHaveBeenCalledWith({
      customerId: 3,
      subject: "Billing question",
      description: undefined,
      priority: "URGENT",
    })
  })

  it("prefills the edit form, hides the customer field, and sends status", async () => {
    const { onSubmit } = renderDialog(outage)

    expect(screen.getByRole("heading", { name: "Edit Ticket" })).toBeInTheDocument()
    expect(screen.queryByLabelText("Customer ID")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Subject")).toHaveValue("No signal")
    expect(screen.getByLabelText("Description")).toHaveValue("Since Monday")
    const [priority, status] = Array.from(document.querySelectorAll("select"))
    expect(priority).toHaveValue("HIGH")
    expect(status).toHaveValue("OPEN")

    fireEvent.change(status, { target: { value: "RESOLVED" } })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit).toHaveBeenCalledWith({
      subject: "No signal",
      description: "Since Monday",
      priority: "HIGH",
      status: "RESOLVED",
    })
  })

  it("shows the error and stays open when saving fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Failed to update ticket"))
    const { onOpenChange } = renderDialog(outage, onSubmit)

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to update ticket")
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("closes on cancel", () => {
    const { onOpenChange } = renderDialog()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
