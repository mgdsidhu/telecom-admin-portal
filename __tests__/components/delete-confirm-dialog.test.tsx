import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { DeleteConfirmDialog } from "@/components/delete-confirm-dialog"

function renderDialog(onConfirm: () => Promise<void>) {
  const onOpenChange = vi.fn()
  render(
    <DeleteConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Delete Plan"
      description="Are you sure?"
      onConfirm={onConfirm}
    />
  )
  return { onOpenChange }
}

describe("DeleteConfirmDialog", () => {
  it("closes after a successful delete", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const { onOpenChange } = renderDialog(onConfirm)

    fireEvent.click(screen.getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("stays open and shows the error when the delete fails", async () => {
    const onConfirm = vi
      .fn()
      .mockRejectedValue(new Error("Failed to delete plan: Plan is still in use."))
    const { onOpenChange } = renderDialog(onConfirm)

    fireEvent.click(screen.getByRole("button", { name: "Delete" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to delete plan: Plan is still in use."
    )
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled()
  })

  it("disables the delete button while the request is in flight", async () => {
    let finish: () => void = () => {}
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    renderDialog(onConfirm)

    fireEvent.click(screen.getByRole("button", { name: "Delete" }))

    expect(await screen.findByRole("button", { name: "Deleting..." })).toBeDisabled()
    finish()
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
  })
})
