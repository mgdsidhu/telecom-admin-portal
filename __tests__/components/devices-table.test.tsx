import { render, screen, fireEvent, within } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { DevicesTable } from "@/components/devices-table"
import type { Device } from "@/hooks/use-devices"

const devices: Device[] = [
  {
    id: 1,
    imei: "359075143427960",
    model: "Google Pixel 8",
    sim_number: "8901812259911791304",
    customer_id: 3,
    customer_name: "Ada Lovelace",
    status: "ASSIGNED",
    assigned_at: null,
    created_at: null,
  },
  {
    id: 2,
    imei: "353593454772350",
    model: "iPhone 15",
    sim_number: "8901778923711212808",
    customer_id: null,
    customer_name: null,
    status: "AVAILABLE",
    assigned_at: null,
    created_at: null,
  },
]

function renderTable() {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(<DevicesTable devices={devices} onEdit={onEdit} onDelete={onDelete} />)
  return { onEdit, onDelete }
}

describe("DevicesTable", () => {
  it("renders the expected column headers", () => {
    renderTable()

    const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent)
    expect(headers).toEqual(["ID", "IMEI", "Model", "SIM Number", "Customer", "Status", "Actions"])
  })

  it("renders device details and a dash for unassigned devices", () => {
    renderTable()

    const [, first, second] = screen.getAllByRole("row")
    expect(within(first).getByText("359075143427960")).toBeInTheDocument()
    expect(within(first).getByText("Ada Lovelace")).toBeInTheDocument()
    expect(within(first).getByText("ASSIGNED")).toBeInTheDocument()
    expect(within(second).getByText("-")).toBeInTheDocument()
    expect(within(second).getByText("AVAILABLE")).toBeInTheDocument()
  })

  it("calls onEdit and onDelete with the clicked row's device", () => {
    const { onEdit, onDelete } = renderTable()

    fireEvent.click(screen.getByRole("button", { name: `Edit device ${devices[1].id}` }))
    fireEvent.click(screen.getByRole("button", { name: `Delete device ${devices[1].id}` }))

    expect(onEdit).toHaveBeenCalledWith(devices[1])
    expect(onDelete).toHaveBeenCalledWith(devices[1])
  })

  it("renders an empty body when there are no devices", () => {
    render(<DevicesTable devices={[]} onEdit={vi.fn()} onDelete={vi.fn()} />)
    expect(screen.getAllByRole("row")).toHaveLength(1)
  })
})
