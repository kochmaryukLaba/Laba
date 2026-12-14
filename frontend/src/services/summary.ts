import type { Task } from '../types/task'

export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

// Адрес Node API читается из переменной окружения, чтобы смена порта не требовала правки кода
const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'
).replace(/\/$/, '')

export async function getTaskSummary(items: Task[]): Promise<TaskSummary> {
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Минимизация данных: отправляем только status и dueDate (без title, owner_id, email и токенов)
      body: JSON.stringify({
        items: items.map(({ status, dueDate }) => ({
          status,
          dueDate: dueDate || null,
        })),
      }),
    })
  } catch {
    // Если процесс backend остановлен, сообщаем об этом понятно; CRUD через Supabase остаётся рабочим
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