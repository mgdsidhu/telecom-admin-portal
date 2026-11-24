import { render, screen } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { createRef } from "react"
import { TableScrollArea, stickyActionsClassName } from "@/components/table-scroll-area"
import { CustomersTable } from "@/components/customers-table"

describe("TableScrollArea", () => {
  it("owns both scroll axes and flattens the inner table container", () => {
    render(
      <TableScrollArea data-testid="area" className="extra">
        <CustomersTable customers={[]} onEdit={vi.fn()} onDelete={vi.fn()} />
      </TableScrollArea>
    )

    const area = screen.getByTestId("area")
    expect(area).toHaveClass("h-full", "overflow-auto", "extra")
    expect(area.className).toContain("[&_[data-slot=table-container]]:overflow-visible")
  })

  it("forwards refs so infinite scroll can observe it", () => {
    const ref = createRef<HTMLDivElement>()
    render(<TableScrollArea ref={ref} />)
    expect(ref.current).toBeInstanceOf(HTMLDivElement)
  })

  it("pins the actions column in data tables", () => {
    render(<CustomersTable customers={[]} onEdit={vi.fn()} onDelete={vi.fn()} />)

    const actions = screen.getByRole("columnheader", { name: "Actions" })
    for (const cls of stickyActionsClassName.split(" ")) {
      expect(actions).toHaveClass(cls)
    }
  })
})
