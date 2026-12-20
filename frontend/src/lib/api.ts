// Адрес Node API читается из переменной окружения, чтобы смена порта не требовала правки кода
const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'
).replace(/\/$/, '')

export type ApiErrorPayload = {
  code?: string
  message?: string
  fields?: Record<string, string>
}

export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>

  constructor(status: number, error?: ApiErrorPayload | null) {
    super(error?.message ?? `Ошибка API: ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = error?.code ?? 'API_ERROR'
    this.fields = error?.fields
  }
}

// Общий helper для защищённых запросов к Node API.
// Access token всегда берётся из актуальной Session (useAuth) непосредственно перед запросом
// и не кэшируется отдельно от сессии.
export async function apiFetch<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...init.headers,
      },
    })
  } catch {
    throw new Error(
      'Сервер Node API недоступен. Убедитесь, что backend запущен.',
    )
  }

  const payload = (await response.json().catch(() => null)) as {
    data?: T
    error?: ApiErrorPayload
  } | null

  if (!response.ok) {
    throw new ApiError(response.status, payload?.error)
  }

  if (!payload || payload.data === undefined) {
    throw new Error('Сервер вернул некорректный ответ.')
  }

  return payload.data
}
