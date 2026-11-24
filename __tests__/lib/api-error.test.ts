import { describe, expect, it } from "vitest"
import { apiError } from "@/lib/api-error"
import { jsonResponse } from "../helpers"

describe("apiError", () => {
  it("appends field validation errors from a problem body", async () => {
    const res = jsonResponse(
      {
        detail: "Request validation failed.",
        errors: [
          { field: "firstName", message: "must not be blank" },
          { field: "email", message: "must be a well-formed email address" },
        ],
      },
      false,
      400
    )

    const error = await apiError(res, "Failed to create customer")

    expect(error.message).toBe(
      "Failed to create customer: firstName must not be blank; email must be a well-formed email address"
    )
  })

  it("falls back to the problem detail when there are no field errors", async () => {
    const res = jsonResponse({ detail: "Plan 999 does not exist." }, false, 400)

    const error = await apiError(res, "Failed to create customer")

    expect(error.message).toBe("Failed to create customer: Plan 999 does not exist.")
  })

  it("ignores malformed field errors", async () => {
    const res = jsonResponse({ errors: [{ field: 1 }, null], detail: "Conflict." }, false, 409)

    const error = await apiError(res, "Failed to update plan")

    expect(error.message).toBe("Failed to update plan: Conflict.")
  })

  it("uses only the fallback when the body is empty or not JSON", async () => {
    const res = {
      ok: false,
      status: 404,
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input")
      },
    } as unknown as Response

    expect((await apiError(res, "Failed to delete device")).message).toBe("Failed to delete device")
    expect((await apiError(jsonResponse(null, false, 500), "Failed")).message).toBe("Failed")
  })
})
