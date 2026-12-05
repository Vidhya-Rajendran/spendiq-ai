import type { z } from 'zod'

export const API_BASE_PATH = '/api/v1'

export class ApiError extends Error {
  readonly status: number
  readonly requestId: string | null

  constructor(message: string, status: number, requestId: string | null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.requestId = requestId
  }
}

interface ProblemDetails {
  title?: string
  detail?: string
}

async function readProblem(response: Response): Promise<ProblemDetails> {
  try {
    return (await response.json()) as ProblemDetails
  } catch {
    return {}
  }
}

/** Fetches a same-origin API resource and validates the response body against a Zod schema. */
export async function apiGet<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal) {
  const response = await fetch(`${API_BASE_PATH}${path}`, {
    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    credentials: 'same-origin',
    signal,
  })
  const requestId = response.headers.get('x-request-id')
  if (!response.ok) {
    const problem = await readProblem(response)
    throw new ApiError(
      problem.detail ?? problem.title ?? response.statusText,
      response.status,
      requestId,
    )
  }
  return schema.parse(await response.json())
}
