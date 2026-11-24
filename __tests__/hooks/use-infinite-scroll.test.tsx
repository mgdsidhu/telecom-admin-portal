import { renderHook } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"

function scrollable({ scrollTop = 0, scrollHeight = 1000, clientHeight = 400 } = {}) {
  const el = document.createElement("div")
  Object.defineProperties(el, {
    scrollTop: { value: scrollTop, writable: true },
    scrollHeight: { value: scrollHeight },
    clientHeight: { value: clientHeight },
  })
  return el
}

function setup(
  el: HTMLElement | null,
  overrides: Partial<{ hasNext: boolean; loading: boolean; threshold: number }> = {}
) {
  const loadMore = vi.fn()
  const hook = renderHook(() =>
    useInfiniteScroll({
      scrollRef: { current: el },
      loadMore,
      hasNext: true,
      loading: false,
      ...overrides,
    })
  )
  return { loadMore, ...hook }
}

describe("useInfiniteScroll", () => {
  it("loads more when scrolled within the default 200px threshold", () => {
    const el = scrollable({ scrollTop: 450 })
    const { loadMore } = setup(el)

    el.dispatchEvent(new Event("scroll"))

    expect(loadMore).toHaveBeenCalledTimes(1)
  })

  it("does nothing while far from the bottom", () => {
    const el = scrollable({ scrollTop: 100 })
    const { loadMore } = setup(el)

    el.dispatchEvent(new Event("scroll"))

    expect(loadMore).not.toHaveBeenCalled()
  })

  it("respects a custom threshold", () => {
    const el = scrollable({ scrollTop: 100 })
    const { loadMore } = setup(el, { threshold: 600 })

    el.dispatchEvent(new Event("scroll"))

    expect(loadMore).toHaveBeenCalled()
  })

  it("does not load while a page is already loading or when there is no next page", () => {
    const busy = scrollable({ scrollTop: 600 })
    const done = scrollable({ scrollTop: 600 })
    const { loadMore: whileLoading } = setup(busy, { loading: true })
    const { loadMore: atEnd } = setup(done, { hasNext: false })

    busy.dispatchEvent(new Event("scroll"))
    done.dispatchEvent(new Event("scroll"))

    expect(whileLoading).not.toHaveBeenCalled()
    expect(atEnd).not.toHaveBeenCalled()
  })

  it("removes its listener on unmount", () => {
    const el = scrollable({ scrollTop: 600 })
    const { loadMore, unmount } = setup(el)

    unmount()
    el.dispatchEvent(new Event("scroll"))

    expect(loadMore).not.toHaveBeenCalled()
  })

  it("is a no-op without a scroll element", () => {
    expect(() => setup(null)).not.toThrow()
  })
})
