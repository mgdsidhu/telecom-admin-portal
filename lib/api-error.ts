interface ProblemDetail {
  detail?: unknown
  errors?: unknown
}

function fieldErrors(errors: unknown): string | null {
  if (!Array.isArray(errors)) return null
  const parts = errors
    .map((e) =>
      e && typeof e.field === "string" && typeof e.message === "string"
        ? `${e.field} ${e.message}`
        : null
    )
    .filter((part): part is string => part !== null)
  return parts.length > 0 ? parts.join("; ") : null
}

/**
 * Builds the Error a hook throws for a failed write. The message starts with `fallback` and
 * appends the reason from the backend's RFC 9457 problem body when there is one, so the
 * form dialogs can show users why a save was rejected.
 */
export async function apiError(res: Response, fallback: string): Promise<Error> {
  let reason: string | null = null
  try {
    const body = (await res.json()) as ProblemDetail | null
    if (body) {
      reason = fieldErrors(body.errors) ?? (typeof body.detail === "string" ? body.detail : null)
    }
  } catch {
    // Empty or non-JSON body (e.g. a 404 for an unknown id): the fallback says enough.
  }
  return new Error(reason ? `${fallback}: ${reason}` : fallback)
}
