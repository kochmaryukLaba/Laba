import type { SupabaseClient } from '@supabase/supabase-js'
import { HttpError, mapSupabaseError } from './errors.js'
import { isValidIsoDate, type SummaryTaskStatus } from './summary.js'

export type TaskPriority = 'не горит' | 'средний' | 'горит'

// Входной контракт создания: только редактируемые предметные поля (без owner_id, id и created_at)
export type CreateTaskInput = {
  tagId: string
  title: string
  description: string
  status: SummaryTaskStatus
  dueDate: string
  priority: TaskPriority
}

export type TaskRow = {
  id: string
  owner_id: string
  tag_id: string
  title: string
  description: string
  status: SummaryTaskStatus
  due_date: string
  priority: TaskPriority
  created_at: string
  tags: { id: string; name: string } | null
}

export const taskColumns = `
  id, owner_id, tag_id, title, description,
  status, due_date, priority, created_at,
  tags(id, name)
`

const VALID_STATUSES = new Set<string>(['В планах', 'В процессе', 'Завершено'])
const VALID_PRIORITIES = new Set<string>(['не горит', 'средний', 'горит'])

// Runtime-валидация тела POST /api/tasks.
// Не копирует неизвестные свойства через spread и явно отклоняет owner_id.
export function parseCreateTask(value: unknown): CreateTaskInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Ожидается JSON-объект')
  }

  const body = value as Record<string, unknown>

  if ('owner_id' in body || 'ownerId' in body) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Поле владельца определяется сервером по токену и не принимается в теле запроса',
      { owner_id: 'Поле owner_id не допускается во входном контракте' },
    )
  }

  const fields: Record<string, string> = {}

  const rawTagId = typeof body.tagId === 'string' ? body.tagId.trim() : ''
  if (!rawTagId || rawTagId.length > 50) {
    fields.tagId = 'Выберите корректный тег'
  }

  const rawTitle = typeof body.title === 'string' ? body.title.trim() : ''
  if (rawTitle.length < 3 || rawTitle.length > 100) {
    fields.title = 'Название должно содержать от 3 до 100 символов'
  }

  const rawDescription =
    typeof body.description === 'string' ? body.description.trim() : null
  if (rawDescription === null || rawDescription.length > 2000) {
    fields.description = 'Описание должно быть строкой до 2000 символов'
  }

  const rawStatus = typeof body.status === 'string' ? body.status : ''
  if (!VALID_STATUSES.has(rawStatus)) {
    fields.status = 'Допустимые статусы: В планах, В процессе, Завершено'
  }

  const rawDueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : ''
  if (!isValidIsoDate(rawDueDate)) {
    fields.dueDate = 'Укажите корректную дату в формате YYYY-MM-DD'
  }

  const rawPriority = typeof body.priority === 'string' ? body.priority : ''
  if (!VALID_PRIORITIES.has(rawPriority)) {
    fields.priority = 'Допустимые приоритеты: не горит, средний, горит'
  }

  if (rawStatus === 'Завершено' && rawDescription !== null && rawDescription === '') {
    fields.description = 'Для завершённой задачи заполните описание результата'
  }

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Проверьте заполнение полей задачи', fields)
  }

  return {
    tagId: rawTagId,
    title: rawTitle,
    description: rawDescription ?? '',
    status: rawStatus as SummaryTaskStatus,
    dueDate: rawDueDate,
    priority: rawPriority as TaskPriority,
  }
}

export async function createTaskInSupabase(
  supabase: SupabaseClient,
  userId: string,
  input: CreateTaskInput,
): Promise<TaskRow> {
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      owner_id: userId,
      tag_id: input.tagId,
      title: input.title,
      description: input.description,
      status: input.status,
      due_date: input.dueDate,
      priority: input.priority,
    })
    .select(taskColumns)
    .single()

  if (error) {
    throw mapSupabaseError(error)
  }

  return data as unknown as TaskRow
}
