import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { DeviceFormDialog } from "@/components/device-form-dialog"
import type { Device } from "@/hooks/use-devices"

const pixel: Device = {
  id: 4,
  imei: "359075143427960",
  model: "Google Pixel 8",
  sim_number: "8901812259911791304",
  customer_id: 12,
  customer_name: "Ada Lovelace",
  status: "ASSIGNED",
  assigned_at: null,
  created_at: null,
}

function renderDialog(
  device: Device | null = null,
  onSubmit = vi.fn().mockResolvedValue(undefined)
) {
  const onOpenChange = vi.fn()
  render(<DeviceFormDialog open onOpenChange={onOpenChange} device={device} onSubmit={onSubmit} />)
  return { onSubmit, onOpenChange }
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe("DeviceFormDialog", () => {
  it("requires IMEI, model, and SIM but not customer", () => {
    renderDialog()

    expect(screen.getByRole("heading", { name: "Add Device" })).toBeInTheDocument()
    expect(screen.getByLabelText("IMEI")).toBeRequired()
    expect(screen.getByLabelText("Model")).toBeRequired()
    expect(screen.getByLabelText("SIM Number")).toBeRequired()
    expect(screen.getByLabelText("Customer ID (optional)")).not.toBeRequired()
    expect(document.querySelector("select")).toBeNull()
  })

  it("does not submit while required fields are empty", () => {
    const { onSubmit } = renderDialog()

    fireEvent.click(screen.getByRole("button", { name: "Add Device" }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("sends a null customerId for unassigned devices", async () => {
    const { onSubmit, onOpenChange } = renderDialog()

    type("IMEI", "123456789012345")
    type("Model", "iPhone 15")
    type("SIM Number", "8901")
    fireEvent.click(screen.getByRole("button", { name: "Add Device" }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onSubmit).toHaveBeenCalledWith({
      imei: "123456789012345",
      model: "iPhone 15",
      simNumber: "8901",
      customerId: null,
    })
  })

  it("parses the customer id as a number", async () => {
    const { onSubmit } = renderDialog()

    type("IMEI", "1")
    type("Model", "m")
    type("SIM Number", "s")
    type("Customer ID (optional)", "42")
    fireEvent.click(screen.getByRole("button", { name: "Add Device" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ customerId: 42 })
  })

  it("prefills the edit form and sends the chosen status", async () => {
    const { onSubmit } = renderDialog(pixel)

    expect(screen.getByRole("heading", { name: "Edit Device" })).toBeInTheDocument()
    expect(screen.getByLabelText("IMEI")).toHaveValue("359075143427960")
    expect(screen.getByLabelText("Model")).toHaveValue("Google Pixel 8")
    expect(screen.getByLabelText("SIM Number")).toHaveValue("8901812259911791304")
    expect(screen.getByLabelText("Customer ID (optional)")).toHaveValue(12)
    const status = document.querySelector("select") as HTMLSelectElement
    expect(status).toHaveValue("ASSIGNED")

    fireEvent.change(status, { target: { value: "LOST" } })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit).toHaveBeenCalledWith({
      imei: "359075143427960",
      model: "Google Pixel 8",
      simNumber: "8901812259911791304",
      customerId: 12,
      status: "LOST",
    })
  })

  it("shows the error and stays open when saving fails", async () => {
    const { onOpenChange } = renderDialog(pixel, vi.fn().mockRejectedValue("nope"))

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong")
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("closes on cancel", () => {
    const { onOpenChange } = renderDialog()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
