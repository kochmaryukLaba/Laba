// Допустимые статусы задач нашей предметной области (совпадают с CHECK в БД)
export type SummaryTaskStatus = 'В планах' | 'В процессе' | 'Завершено'

// Минимальный набор полей, нужный серверу для расчёта сводки
export type SummaryTask = {
  status: SummaryTaskStatus
  dueDate: string | null
}

export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

// Управляемая HTTP-ошибка: перехватывается в error handler и отдаётся клиенту в едином JSON-формате
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

const VALID_STATUSES = new Set<string>(['В планах', 'В процессе', 'Завершено'])
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

// Проверка реальной календарной даты YYYY-MM-DD (отсекает невозможные даты вроде 2026-02-31)
function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

// Type guard: проверяет структуру каждого элемента массива во время выполнения (runtime)
function isSummaryTask(value: unknown): value is SummaryTask {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const record = value as { status?: unknown; dueDate?: unknown }
  if (typeof record.status !== 'string' || !VALID_STATUSES.has(record.status)) {
    return false
  }
  if (record.dueDate !== null) {
    if (typeof record.dueDate !== 'string' || !isValidIsoDate(record.dueDate)) {
      return false
    }
  }
  return true
}

// Runtime-валидация JSON: типы TypeScript стираются после компиляции в JS,
// поэтому request.body проверяется вручную и при ошибке возвращает 400
export function parseSummaryBody(value: unknown): SummaryTask[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Ожидается JSON-объект')
  }
  const items = (value as { items?: unknown }).items
  // Ограничиваем размер массива, чтобы endpoint не принимал бесконечное тело
  if (!Array.isArray(items) || items.length > 500) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'items должен быть массивом до 500 элементов',
    )
  }
  if (!items.every(isSummaryTask)) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Проверьте поля элементов: допустимые status и dueDate (YYYY-MM-DD или null)',
    )
  }
  return items
}

// Чистая функция расчёта: не зависит от Express и системных часов (today передаётся аргументом).
// Просрочена только незавершённая задача со сроком строго раньше today (сегодня — не просрочена).
export function calculateTaskSummary(
  items: SummaryTask[],
  today: string,
): TaskSummary {
  return {
    active: items.filter((item) => item.status !== 'Завершено').length,
    completed: items.filter((item) => item.status === 'Завершено').length,
    overdue: items.filter(
      (item) =>
        item.status !== 'Завершено' &&
        item.dueDate !== null &&
        item.dueDate < today,
    ).length,
  }
}