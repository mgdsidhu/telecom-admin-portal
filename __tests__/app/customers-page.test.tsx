import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import CustomersPage from "@/app/customers/page"
import { useCustomers, type Customer } from "@/hooks/use-customers"
import { usePlans, type Plan } from "@/hooks/use-plans"

vi.mock("next/navigation", () => ({ usePathname: () => "/customers" }))
// Polls /api/health on an interval; covered by its own test.
vi.mock("@/components/health-status", () => ({ HealthStatus: () => null }))
vi.mock("@/hooks/use-customers", () => ({ useCustomers: vi.fn() }))
vi.mock("@/hooks/use-plans", () => ({ usePlans: vi.fn() }))

const plan: Plan = {
  id: 2,
  name: "Standard",
  monthly_price: 35,
  data_limit_gb: 20,
  minutes_limit: 1000,
  sms_limit: 1000,
  is_active: true,
}

const ada: Customer = {
  id: 1,
  first_name: "Ada",
  last_name: "Lovelace",
  email: "ada@example.com",
  phone: "555-0100",
  plan_id: 2,
  plan_name: "Standard",
  status: "ACTIVE",
  balance: 1234.5,
  activated_at: null,
  created_at: null,
}

function mockCustomers(overrides: Partial<ReturnType<typeof useCustomers>> = {}) {
  const value = {
    customers: [ada],
    loading: false,
    error: null,
    fetchCustomers: vi.fn(),
    createCustomer: vi.fn().mockResolvedValue(ada),
    updateCustomer: vi.fn().mockResolvedValue(ada),
    deleteCustomer: vi.fn().mockResolvedValue(undefined),
  }
  vi.mocked(useCustomers).mockReturnValue({ ...value, ...overrides })
  return value
}

describe("CustomersPage", () => {
  beforeEach(() => {
    vi.mocked(usePlans).mockReturnValue({ plans: [plan] } as ReturnType<typeof usePlans>)
  })

  it("renders the customers table inside the scroll area with sidebar navigation", async () => {
    mockCustomers()
    render(<CustomersPage />)

    const table = screen.getByRole("table")
    expect(table.closest("[data-slot=table-scroll-area]")).not.toBeNull()
    expect(within(table).getByText("Ada Lovelace")).toBeInTheDocument()
    expect(within(table).getByText("$1,234.50")).toBeInTheDocument()
    const activeLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("data-active") === "true")
    expect(activeLinks.map((link) => link.textContent)).toEqual(["Customers"])
  })

  it("shows loading and error states", () => {
    mockCustomers({ loading: true })
    const { rerender } = render(<CustomersPage />)
    expect(screen.getByText("Loading...")).toBeInTheDocument()

    mockCustomers({ error: "Failed to fetch customers" })
    rerender(<CustomersPage />)
    expect(screen.getByText("Failed to fetch customers")).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
  })

  it("creates a customer through the add dialog", async () => {
    const hook = mockCustomers()
    render(<CustomersPage />)

    fireEvent.click(screen.getByRole("button", { name: "Add Customer" }))
    const dialog = await screen.findByRole("dialog")
    for (const [label, value] of [
      ["First Name", "Grace"],
      ["Last Name", "Hopper"],
      ["Email", "grace@example.com"],
      ["Phone", "555-0101"],
    ]) {
      fireEvent.change(within(dialog).getByLabelText(label), { target: { value } })
    }
    fireEvent.change(dialog.querySelector("select") as HTMLSelectElement, {
      target: { value: "2" },
    })
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Customer" }))

    await waitFor(() => expect(hook.createCustomer).toHaveBeenCalled())
    expect(hook.createCustomer.mock.calls[0][0]).toMatchObject({ firstName: "Grace", planId: 2 })
    expect(hook.updateCustomer).not.toHaveBeenCalled()
  })

  it("edits a customer from the row action", async () => {
    const hook = mockCustomers()
    render(<CustomersPage />)

    const [edit] = within(screen.getAllByRole("row")[1]).getAllByRole("button")
    fireEvent.click(edit)
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByLabelText("First Name")).toHaveValue("Ada")
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(hook.updateCustomer).toHaveBeenCalled())
    expect(hook.updateCustomer.mock.calls[0][0]).toBe(1)
  })

  it("confirms before deleting a customer", async () => {
    const hook = mockCustomers()
    render(<CustomersPage />)

    const [, remove] = within(screen.getAllByRole("row")[1]).getAllByRole("button")
    fireEvent.click(remove)
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("Are you sure you want to delete Ada Lovelace?")
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(hook.deleteCustomer).toHaveBeenCalledWith(1))
  })
})
