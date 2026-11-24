import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import DevicesPage from "@/app/devices/page"
import { useDevices, type Device } from "@/hooks/use-devices"

vi.mock("next/navigation", () => ({ usePathname: () => "/devices" }))
// Polls /api/health on an interval; covered by its own test.
vi.mock("@/components/health-status", () => ({ HealthStatus: () => null }))
vi.mock("@/hooks/use-devices", () => ({ useDevices: vi.fn() }))

const pixel: Device = {
  id: 5,
  imei: "359075143427960",
  model: "Google Pixel 8",
  sim_number: "8901",
  customer_id: null,
  customer_name: null,
  status: "AVAILABLE",
  assigned_at: null,
  created_at: null,
}

function mockDevices(overrides: Partial<ReturnType<typeof useDevices>> = {}) {
  const value = {
    devices: [pixel],
    loading: false,
    error: null,
    fetchDevices: vi.fn(),
    createDevice: vi.fn().mockResolvedValue(pixel),
    updateDevice: vi.fn().mockResolvedValue(pixel),
    deleteDevice: vi.fn().mockResolvedValue(undefined),
  }
  vi.mocked(useDevices).mockReturnValue({ ...value, ...overrides })
  return value
}

describe("DevicesPage", () => {
  it("renders the inventory in a scroll area", async () => {
    mockDevices()
    render(<DevicesPage />)

    expect(screen.getByText("Device Inventory")).toBeInTheDocument()
    const table = screen.getByRole("table")
    expect(table.closest("[data-slot=table-scroll-area]")).not.toBeNull()
    expect(within(table).getByText("Google Pixel 8")).toBeInTheDocument()
  })

  it("shows loading and error states", () => {
    mockDevices({ loading: true })
    const { rerender } = render(<DevicesPage />)
    expect(screen.getByText("Loading...")).toBeInTheDocument()

    mockDevices({ error: "Failed to fetch devices" })
    rerender(<DevicesPage />)
    expect(screen.getByText("Failed to fetch devices")).toBeInTheDocument()
  })

  it("creates a device through the add dialog", async () => {
    const hook = mockDevices()
    render(<DevicesPage />)

    fireEvent.click(screen.getByRole("button", { name: "Add Device" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("IMEI"), { target: { value: "1" } })
    fireEvent.change(within(dialog).getByLabelText("Model"), { target: { value: "iPhone" } })
    fireEvent.change(within(dialog).getByLabelText("SIM Number"), { target: { value: "2" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Device" }))

    await waitFor(() => expect(hook.createDevice).toHaveBeenCalled())
    expect(hook.createDevice.mock.calls[0][0]).toMatchObject({ model: "iPhone", customerId: null })
  })

  it("edits a device from the row action", async () => {
    const hook = mockDevices()
    render(<DevicesPage />)

    fireEvent.click(within(screen.getAllByRole("row")[1]).getAllByRole("button")[0])
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(hook.updateDevice).toHaveBeenCalled())
    expect(hook.updateDevice.mock.calls[0][0]).toBe(5)
  })

  it("confirms before deleting a device", async () => {
    const hook = mockDevices()
    render(<DevicesPage />)

    fireEvent.click(within(screen.getAllByRole("row")[1]).getAllByRole("button")[1])
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("Google Pixel 8 (359075143427960)")
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(hook.deleteDevice).toHaveBeenCalledWith(5))
  })
})
