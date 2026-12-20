import type { SupabaseClient } from '@supabase/supabase-js'
import { HttpError, mapSupabaseError } from './errors.js'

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

export type SummaryDateRange = {
  from?: string
  to?: string
  today: string
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_RANGE_DAYS = 3660

// Проверка реальной календарной даты YYYY-MM-DD (отсекает невозможные даты вроде 2026-02-31)
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function daysBetween(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  return Math.round((end - start) / 86_400_000)
}

// Runtime-валидация query-параметров GET /api/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
export function parseDateRange(
  query: Record<string, unknown>,
  today: string = new Date().toISOString().slice(0, 10),
): SummaryDateRange {
  const fields: Record<string, string> = {}

  const rawFrom = query.from
  const rawTo = query.to

  let from: string | undefined
  let to: string | undefined

  if (rawFrom !== undefined && rawFrom !== '') {
    if (typeof rawFrom !== 'string' || !isValidIsoDate(rawFrom)) {
      fields.from = 'Параметр from должен быть календарной датой YYYY-MM-DD'
    } else {
      from = rawFrom
    }
  }

  if (rawTo !== undefined && rawTo !== '') {
    if (typeof rawTo !== 'string' || !isValidIsoDate(rawTo)) {
      fields.to = 'Параметр to должен быть календарной датой YYYY-MM-DD'
    } else {
      to = rawTo
    }
  }

  if (from && to) {
    if (from > to) {
      fields.to = 'Дата окончания периода (to) не может быть раньше даты начала (from)'
    } else if (daysBetween(from, to) > MAX_RANGE_DAYS) {
      fields.to = `Период сводки не может превышать ${MAX_RANGE_DAYS} дней`
    }
  }

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Некорректные параметры периода сводки', fields)
  }

  return { from, to, today }
}

type SummaryTaskRow = {
  status: SummaryTaskStatus
  due_date: string | null
}

// Последовательно читает все страницы разрешённых RLS строк (включительно по range),
// чтобы не терять задачи при превышении лимита одной страницы ответа
export async function loadAllTasksForSummary(
  supabase: SupabaseClient,
  range: SummaryDateRange,
  pageSize: number = 500,
): Promise<SummaryTask[]> {
  const result: SummaryTask[] = []

  for (let offset = 0; ; offset += pageSize) {
    let query = supabase
      .from('tasks')
      .select('status, due_date')
      .order('id', { ascending: true })

    if (range.from) {
      query = query.gte('due_date', range.from)
    }
    if (range.to) {
      query = query.lte('due_date', range.to)
    }

    const { data, error } = await query.range(offset, offset + pageSize - 1)
    if (error) {
      throw mapSupabaseError(error)
    }

    const rows = (data ?? []) as SummaryTaskRow[]
    for (const row of rows) {
      result.push({
        status: row.status,
        dueDate: row.due_date,
      })
    }

    if (rows.length < pageSize) {
      return result
    }
  }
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
