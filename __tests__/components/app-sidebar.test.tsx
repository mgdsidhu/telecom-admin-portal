import { act, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { hydrateRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

const route = vi.hoisted(() => ({ pathname: "/dashboard" }))
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }))
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "dark", setTheme: vi.fn() }) }))

function Sidebar() {
  return (
    <SidebarProvider>
      <AppSidebar />
    </SidebarProvider>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("AppSidebar active state", () => {
  it("hydrates without mismatches when the client pathname differs from the server", async () => {
    route.pathname = "/dashboard"
    const container = document.createElement("div")
    container.innerHTML = renderToString(<Sidebar />)
    document.body.appendChild(container)
    const errors = vi.spyOn(console, "error").mockImplementation(() => {})
    const recoverableErrors = vi.fn()
    route.pathname = "/customers"

    const root = hydrateRoot(container, <Sidebar />, { onRecoverableError: recoverableErrors })
    try {
      await act(async () => {})
      expect(errors).not.toHaveBeenCalled()
      expect(recoverableErrors).not.toHaveBeenCalled()
      const customers = screen.getByRole("link", { name: "Customers" })
      expect(customers).toHaveAttribute("data-active", "true")
      expect(customers.querySelector("svg")).toHaveClass("text-primary")
      const dashboard = screen.getByRole("link", { name: "Dashboard" })
      expect(dashboard).toHaveAttribute("data-active", "false")
      expect(dashboard.querySelector("svg")).not.toHaveClass("text-primary")
    } finally {
      await act(async () => root.unmount())
      container.remove()
    }
  })

  it("updates active links on navigation and matches only complete path segments", () => {
    route.pathname = "/dashboard"
    const { rerender } = render(<Sidebar />)
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("data-active", "true")

    route.pathname = "/customers/123"
    rerender(<Sidebar />)
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("data-active", "false")
    expect(screen.getByRole("link", { name: "Customers" })).toHaveAttribute("data-active", "true")

    route.pathname = "/customers-other"
    rerender(<Sidebar />)
    expect(screen.getByRole("link", { name: "Customers" })).toHaveAttribute("data-active", "false")
  })
})
