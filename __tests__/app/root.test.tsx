import { renderToStaticMarkup } from "react-dom/server"
import { describe, it, expect, vi } from "vitest"
import Home from "@/app/page"
import RootLayout, { metadata } from "@/app/layout"

const redirect = vi.hoisted(() => vi.fn())
vi.mock("next/navigation", () => ({ redirect }))

describe("app root", () => {
  it("redirects / to the dashboard", () => {
    Home()
    expect(redirect).toHaveBeenCalledWith("/dashboard")
  })

  it("renders the root layout with page metadata", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>child content</p>
      </RootLayout>
    )

    expect(html).toContain('<html lang="en"')
    expect(html).toContain("child content")
    expect(metadata.title).toBe("Telecom Demo Admin")
  })
})
