import { test, expect } from "@playwright/test"

test.describe("Navigation", () => {
  test("should navigate to all main pages", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveTitle(/Telecom Demo/)

    await page.goto("/dashboard")
    await expect(page.getByLabel("breadcrumb")).toBeVisible()

    await page.goto("/customers")
    await expect(page.locator("table")).toBeVisible()

    await page.goto("/plans")
    await expect(page.locator("table")).toBeVisible()

    await page.goto("/devices")
    await expect(page.locator("table")).toBeVisible()

    await page.goto("/usage")
    await expect(page.locator("table")).toBeVisible()

    await page.goto("/tickets")
    await expect(page.locator("table")).toBeVisible()
  })

  test("sidebar navigation works correctly", async ({ page }) => {
    const hydrationErrors: string[] = []
    page.on("console", (message) => {
      if (/hydrat|server rendered HTML/i.test(message.text())) {
        hydrationErrors.push(message.text())
      }
    })
    await page.goto("/")
    await expect(page).toHaveURL(/.*dashboard/)
    const sidebar = page.locator('[data-sidebar="menu"]')
    const dashboard = sidebar.getByRole("link", { name: "Dashboard", exact: true })
    await expect(dashboard).toHaveAttribute("data-active", "true")
    await expect(dashboard.locator("svg")).toHaveClass(/text-primary/)

    const customers = sidebar.getByRole("link", { name: "Customers", exact: true })
    await customers.click()
    await expect(page).toHaveURL(/.*customers/)
    await expect(customers).toHaveAttribute("data-active", "true")
    await expect(dashboard).toHaveAttribute("data-active", "false")

    await page.getByRole("link", { name: /plans/i }).click()
    await expect(page).toHaveURL(/.*plans/)

    await page.getByRole("link", { name: /devices/i }).click()
    await expect(page).toHaveURL(/.*devices/)
    await page.reload()
    const devices = sidebar.getByRole("link", { name: "Devices", exact: true })
    await expect(devices).toHaveAttribute("data-active", "true")
    await expect(devices.locator("svg")).toHaveClass(/text-primary/)
    expect(hydrationErrors).toEqual([])
  })
})
