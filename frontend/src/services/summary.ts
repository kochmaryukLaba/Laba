import type { Task } from '../types/task'

export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'
).replace(/\/$/, '')

export async function getTaskSummary(items: Task[]): Promise<TaskSummary> {
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map(({ status, dueDate }) => ({
          status,
          dueDate: dueDate || null,
        })),
      }),
    })
  } catch {
    throw new Error(
      'API сводки недоступен. Убедитесь, что backend запущен (CRUD через Supabase продолжает работать).',
    )
  }

  const payload = (await response.json().catch(() => null)) as {
    data?: TaskSummary
    error?: { message?: string }
  } | null

  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? `Ошибка API: ${response.status}`,
    )
  }

  if (!payload?.data) {
    throw new Error('Сервер вернул некорректный ответ сводки.')
  }

  return payload.data
}