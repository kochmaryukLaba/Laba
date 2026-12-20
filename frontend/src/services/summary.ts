import { apiFetch } from '../lib/api'

export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

export type SummaryPeriod = {
  from?: string
  to?: string
}

// Сводка запрашивается через GET /api/summary: сервер сам загружает разрешённые RLS строки из БД
export async function getTaskSummary(
  accessToken: string,
  period: SummaryPeriod = {},
): Promise<TaskSummary> {
  const params = new URLSearchParams()
  if (period.from) params.set('from', period.from)
  if (period.to) params.set('to', period.to)

  const queryString = params.toString()
  const path = queryString ? `/api/summary?${queryString}` : '/api/summary'

  return apiFetch<TaskSummary>(path, accessToken, {
    method: 'GET',
  })
}
