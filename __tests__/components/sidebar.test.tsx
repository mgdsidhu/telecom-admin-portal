import { render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { Users } from "lucide-react"
import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { TeamSwitcher } from "@/components/team-switcher"
import { SidebarProvider } from "@/components/ui/sidebar"

const setTheme = vi.fn()
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "dark", setTheme }) }))

describe("sidebar navigation", () => {
  it("renders nested items in a collapsible group that starts open when active", () => {
    render(
      <SidebarProvider>
        <NavMain
          items={[
            {
              title: "Accounts",
              url: "/accounts",
              icon: Users,
              isActive: true,
              items: [{ title: "Billing", url: "/accounts/billing" }],
            },
            { title: "Plans", url: "/plans" },
          ]}
        />
      </SidebarProvider>
    )

    expect(screen.getByRole("button", { name: "Accounts" })).toHaveAttribute("data-state", "open")
    expect(screen.getByRole("link", { name: "Billing" })).toHaveAttribute(
      "href",
      "/accounts/billing"
    )
    expect(screen.getByRole("link", { name: "Plans" })).toHaveAttribute("data-active", "false")
  })

  it("toggles the theme from the user menu", async () => {
    render(
      <SidebarProvider>
        <NavUser user={{ name: "Admin User", email: "admin@example.com", avatar: "" }} />
      </SidebarProvider>
    )

    fireEvent.keyDown(screen.getByRole("button", { name: /Admin User/ }), { key: "Enter" })
    fireEvent.click(await screen.findByRole("menuitem", { name: "Toggle theme" }))

    expect(setTheme).toHaveBeenCalledWith("light")
  })

  it("renders nothing for an empty team list", () => {
    const { container } = render(
      <SidebarProvider>
        <TeamSwitcher teams={[]} />
      </SidebarProvider>
    )

    expect(container.querySelector("[data-sidebar=menu]")).toBeNull()
  })
})
