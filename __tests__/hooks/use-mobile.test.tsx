import { renderHook, act } from "@testing-library/react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { useIsMobile } from "@/hooks/use-mobile"

function mockViewport(width: number) {
  let onChange: (() => void) | undefined
  const removeEventListener = vi.fn()
  vi.stubGlobal("innerWidth", width)
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      addEventListener: (_: string, cb: () => void) => (onChange = cb),
      removeEventListener,
    }))
  )
  return {
    resize(next: number) {
      vi.stubGlobal("innerWidth", next)
      onChange?.()
    },
    removeEventListener,
  }
}

describe("useIsMobile", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("is false on desktop widths", () => {
    mockViewport(1280)
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(false)
  })

  it("is true below the 768px breakpoint", () => {
    mockViewport(500)
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(true)
  })

  it("tracks media query changes and unsubscribes on unmount", () => {
    const viewport = mockViewport(1280)
    const { result, unmount } = renderHook(() => useIsMobile())

    act(() => viewport.resize(600))
    expect(result.current).toBe(true)

    unmount()
    expect(viewport.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function))
  })
})
