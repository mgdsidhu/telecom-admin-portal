import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { CustomerFormDialog } from "@/components/customer-form-dialog"
import type { Customer } from "@/hooks/use-customers"
import type { Plan } from "@/hooks/use-plans"

const plans: Plan[] = [
  {
    id: 1,
    name: "Basic",
    monthly_price: 20,
    data_limit_gb: 5,
    minutes_limit: 100,
    sms_limit: 100,
    is_active: true,
  },
  {
    id: 2,
    name: "Business Pro",
    monthly_price: 1299.5,
    data_limit_gb: null,
    minutes_limit: null,
    sms_limit: null,
    is_active: true,
  },
  {
    id: 3,
    name: "Legacy",
    monthly_price: 10,
    data_limit_gb: 1,
    minutes_limit: 10,
    sms_limit: 10,
    is_active: false,
  },
]

const ada: Customer = {
  id: 9,
  first_name: "Ada",
  last_name: "Lovelace",
  email: "ada@example.com",
  phone: "555-0100",
  plan_id: 2,
  plan_name: "Business Pro",
  status: "SUSPENDED",
  balance: 12.5,
  activated_at: null,
  created_at: null,
}

function renderDialog(
  customer: Customer | null = null,
  onSubmit = vi.fn().mockResolvedValue(undefined)
) {
  const onOpenChange = vi.fn()
  render(
    <CustomerFormDialog
      open
      onOpenChange={onOpenChange}
      customer={customer}
      plans={plans}
      onSubmit={onSubmit}
    />
  )
  return { onSubmit, onOpenChange }
}

// Radix Select mirrors its value into a hidden native <select> inside forms.
function nativeSelects() {
  return Array.from(document.querySelectorAll("select"))
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe("CustomerFormDialog", () => {
  it("renders the create form with required contact fields and no status", () => {
    renderDialog()

    expect(screen.getByRole("heading", { name: "Add Customer" })).toBeInTheDocument()
    for (const label of ["First Name", "Last Name", "Email", "Phone"]) {
      expect(screen.getByLabelText(label)).toBeRequired()
    }
    expect(screen.getByLabelText("Balance ($)")).toHaveValue(0)
    expect(screen.queryByText("Status")).not.toBeInTheDocument()
    expect(nativeSelects()).toHaveLength(1)
  })

  it("offers only active plans with formatted prices", () => {
    renderDialog()

    const options = Array.from(nativeSelects()[0].options).map((o) => o.textContent)
    expect(options).toContain("Basic - $20.00/mo")
    expect(options).toContain("Business Pro - $1,299.50/mo")
    expect(options.join()).not.toContain("Legacy")
  })

  it("does not submit while required fields are empty", () => {
    const { onSubmit } = renderDialog()

    fireEvent.click(screen.getByRole("button", { name: "Add Customer" }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("submits a camelCase create payload and closes", async () => {
    const { onSubmit, onOpenChange } = renderDialog()

    type("First Name", "Grace")
    type("Last Name", "Hopper")
    type("Email", "grace@example.com")
    type("Phone", "555-0101")
    type("Balance ($)", "")
    fireEvent.change(nativeSelects()[0], { target: { value: "2" } })
    fireEvent.click(screen.getByRole("button", { name: "Add Customer" }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onSubmit).toHaveBeenCalledWith({
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.com",
      phone: "555-0101",
      planId: 2,
      balance: 0,
    })
  })

  it("prefills the edit form and includes status in the payload", async () => {
    const { onSubmit } = renderDialog(ada)

    expect(screen.getByRole("heading", { name: "Edit Customer" })).toBeInTheDocument()
    expect(screen.getByLabelText("First Name")).toHaveValue("Ada")
    expect(screen.getByLabelText("Last Name")).toHaveValue("Lovelace")
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com")
    expect(screen.getByLabelText("Phone")).toHaveValue("555-0100")
    expect(screen.getByLabelText("Balance ($)")).toHaveValue(12.5)
    expect(screen.getByRole("combobox", { name: "Plan" })).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument()
    const [planSelect, statusSelect] = nativeSelects()
    expect(planSelect).toHaveValue("2")
    expect(statusSelect).toHaveValue("SUSPENDED")

    fireEvent.change(statusSelect, { target: { value: "ACTIVE" } })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit).toHaveBeenCalledWith({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      phone: "555-0100",
      planId: 2,
      balance: 12.5,
      status: "ACTIVE",
    })
  })

  it("shows a saving state while the request is in flight", async () => {
    let resolve: () => void = () => {}
    const onSubmit = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    renderDialog(ada, onSubmit)

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(await screen.findByRole("button", { name: "Saving..." })).toBeDisabled()
    resolve()
    await waitFor(() => expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled())
  })

  it("keeps the dialog open and shows the error when saving fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Failed to update customer"))
    const { onOpenChange } = renderDialog(ada, onSubmit)

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to update customer")
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled()
  })

  it("closes without submitting on cancel", () => {
    const { onSubmit, onOpenChange } = renderDialog()

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("renders nothing when closed", () => {
    render(
      <CustomerFormDialog
        open={false}
        onOpenChange={vi.fn()}
        customer={null}
        plans={plans}
        onSubmit={vi.fn()}
      />
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
