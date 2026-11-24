import { vi } from "vitest"

/** Minimal `Response` stand-in for hooks that only read `ok`, `status`, and `json()`. */
export function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500) {
  return { ok, status, json: async () => body } as Response
}

/** Silences and captures `console.error`, which `lib/logger` uses for error-level logs. */
export function captureErrorLogs() {
  return vi.spyOn(console, "error").mockImplementation(() => {})
}
