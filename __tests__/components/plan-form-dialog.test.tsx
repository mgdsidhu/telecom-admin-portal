import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { PlanFormDialog } from "@/components/plan-form-dialog"
import type { Plan } from "@/hooks/use-plans"

const unlimited: Plan = {
  id: 3,
  name: "Unlimited",
  monthly_price: 59.99,
  data_limit_gb: null,
  minutes_limit: null,
  sms_limit: 1000,
  is_active: true,
}

function renderDialog(plan: Plan | null = null, onSubmit = vi.fn().mockResolvedValue(undefined)) {
  const onOpenChange = vi.fn()
  render(<PlanFormDialog open onOpenChange={onOpenChange} plan={plan} onSubmit={onSubmit} />)
  return { onSubmit, onOpenChange }
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe("PlanFormDialog", () => {
  it("requires a name and price; limits are optional", () => {
    renderDialog()

    expect(screen.getByRole("heading", { name: "Add Plan" })).toBeInTheDocument()
    expect(screen.getByLabelText("Plan Name")).toBeRequired()
    expect(screen.getByLabelText("Monthly Price ($)")).toBeRequired()
    for (const label of ["Data (GB)", "Minutes", "SMS"]) {
      expect(screen.getByLabelText(label)).not.toBeRequired()
    }
    expect(document.querySelector("select")).toBeNull()
  })

  it("does not submit while required fields are empty", () => {
    const { onSubmit } = renderDialog()

    fireEvent.click(screen.getByRole("button", { name: "Add Plan" }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("submits numeric limits and null for blank (unlimited) limits", async () => {
    const { onSubmit, onOpenChange } = renderDialog()

    type("Plan Name", "Student")
    type("Monthly Price ($)", "15.5")
    type("Data (GB)", "10")
    fireEvent.click(screen.getByRole("button", { name: "Add Plan" }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Student",
      monthlyPrice: 15.5,
      dataLimitGb: 10,
      minutesLimit: null,
      smsLimit: null,
    })
  })

  it("prefills the edit form and sends isActive", async () => {
    const { onSubmit } = renderDialog(unlimited)

    expect(screen.getByRole("heading", { name: "Edit Plan" })).toBeInTheDocument()
    expect(screen.getByLabelText("Plan Name")).toHaveValue("Unlimited")
    expect(screen.getByLabelText("Monthly Price ($)")).toHaveValue(59.99)
    expect(screen.getByLabelText("Data (GB)")).toHaveValue(null)
    expect(screen.getByLabelText("SMS")).toHaveValue(1000)
    const status = document.querySelector("select") as HTMLSelectElement
    expect(status).toHaveValue("active")

    type("Minutes", "500")
    fireEvent.change(status, { target: { value: "inactive" } })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Unlimited",
      monthlyPrice: 59.99,
      dataLimitGb: null,
      minutesLimit: 500,
      smsLimit: 1000,
      isActive: false,
    })
  })

  it("shows the error and stays open when saving fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Failed to update plan"))
    const { onOpenChange } = renderDialog(unlimited, onSubmit)

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to update plan")
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("closes on cancel", () => {
    const { onOpenChange } = renderDialog()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
