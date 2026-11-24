import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import PlansPage from "@/app/plans/page"
import { usePlans, type Plan } from "@/hooks/use-plans"

vi.mock("next/navigation", () => ({ usePathname: () => "/plans" }))
// Polls /api/health on an interval; covered by its own test.
vi.mock("@/components/health-status", () => ({ HealthStatus: () => null }))
vi.mock("@/hooks/use-plans", () => ({ usePlans: vi.fn() }))

const basic: Plan = {
  id: 1,
  name: "Basic",
  monthly_price: 1999,
  data_limit_gb: 5,
  minutes_limit: 100,
  sms_limit: 100,
  is_active: true,
}

function mockPlans(overrides: Partial<ReturnType<typeof usePlans>> = {}) {
  const value = {
    plans: [basic],
    loading: false,
    error: null,
    fetchPlans: vi.fn(),
    createPlan: vi.fn().mockResolvedValue(basic),
    updatePlan: vi.fn().mockResolvedValue(basic),
    deletePlan: vi.fn().mockResolvedValue(undefined),
  }
  vi.mocked(usePlans).mockReturnValue({ ...value, ...overrides })
  return value
}

describe("PlansPage", () => {
  it("renders plans with formatted prices", () => {
    mockPlans()
    render(<PlansPage />)

    expect(screen.getByText("Service Plans")).toBeInTheDocument()
    expect(within(screen.getByRole("table")).getByText("$1,999.00")).toBeInTheDocument()
  })

  it("shows loading and error states", () => {
    mockPlans({ loading: true })
    const { rerender } = render(<PlansPage />)
    expect(screen.getByText("Loading...")).toBeInTheDocument()

    mockPlans({ error: "Failed to fetch plans" })
    rerender(<PlansPage />)
    expect(screen.getByText("Failed to fetch plans")).toBeInTheDocument()
  })

  it("creates a plan through the add dialog", async () => {
    const hook = mockPlans()
    render(<PlansPage />)

    fireEvent.click(screen.getByRole("button", { name: "Add Plan" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Plan Name"), { target: { value: "Kids" } })
    fireEvent.change(within(dialog).getByLabelText("Monthly Price ($)"), {
      target: { value: "9.99" },
    })
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Plan" }))

    await waitFor(() => expect(hook.createPlan).toHaveBeenCalled())
    expect(hook.createPlan.mock.calls[0][0]).toMatchObject({ name: "Kids", monthlyPrice: 9.99 })
  })

  it("edits a plan from the row action", async () => {
    const hook = mockPlans()
    render(<PlansPage />)

    fireEvent.click(within(screen.getAllByRole("row")[1]).getAllByRole("button")[0])
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(hook.updatePlan).toHaveBeenCalled())
    expect(hook.updatePlan.mock.calls[0][0]).toBe(1)
  })

  it("confirms before deleting a plan", async () => {
    const hook = mockPlans()
    render(<PlansPage />)

    fireEvent.click(within(screen.getAllByRole("row")[1]).getAllByRole("button")[1])
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent('Are you sure you want to delete "Basic"?')
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(hook.deletePlan).toHaveBeenCalledWith(1))
  })
})
