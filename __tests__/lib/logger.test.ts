import { describe, it, expect, vi, afterEach } from "vitest"

async function loadLogger(nodeEnv: string) {
  vi.stubEnv("NODE_ENV", nodeEnv)
  vi.resetModules()
  return import("@/lib/logger")
}

function spyConsole() {
  return {
    debug: vi.spyOn(console, "debug").mockImplementation(() => {}),
    info: vi.spyOn(console, "info").mockImplementation(() => {}),
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
  }
}

describe("logger", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("prefixes messages with the context and merges msg into the payload", async () => {
    const { createLogger } = await loadLogger("test")
    const out = spyConsole()

    createLogger("useThing").error({ status: 500 }, "Request failed")

    expect(out.error).toHaveBeenCalledWith("[useThing] Request failed", {
      status: 500,
      msg: "Request failed",
    })
  })

  it("always emits warn and error but hides debug and info outside development", async () => {
    const { createLogger } = await loadLogger("production")
    const out = spyConsole()
    const log = createLogger("ctx")

    log.debug({}, "d")
    log.info({}, "i")
    log.warn({}, "w")
    log.error({}, "e")

    expect(out.debug).not.toHaveBeenCalled()
    expect(out.info).not.toHaveBeenCalled()
    expect(out.warn).toHaveBeenCalledWith("[ctx] w", { msg: "w" })
    expect(out.error).toHaveBeenCalledWith("[ctx] e", { msg: "e" })
  })

  it("emits debug and info in development", async () => {
    const { createLogger } = await loadLogger("development")
    const out = spyConsole()
    const log = createLogger("ctx")

    log.debug({ page: 1 }, "Fetching")
    log.info({ id: 2 })

    expect(out.debug).toHaveBeenCalledWith("[ctx] Fetching", { page: 1, msg: "Fetching" })
    expect(out.info).toHaveBeenCalledWith("[ctx] ", { id: 2 })
  })

  it("logs without a prefix from the root logger", async () => {
    const { logger } = await loadLogger("test")
    const out = spyConsole()

    logger.warn({ a: 1 }, "plain")

    expect(out.warn).toHaveBeenCalledWith("plain", { a: 1, msg: "plain" })
  })
})
