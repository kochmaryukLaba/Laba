import test from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createApp, type AppDependencies } from './index.js'
import { HttpError, mapSupabaseError } from './errors.js'
import { calculateTaskSummary, parseDateRange } from './summary.js'
import { parseCreateTask, type TaskRow } from './tasks.js'

// 1. Чистая функция сводки: пустой набор и граничная дата просрочки
test('calculateTaskSummary: empty task list', () => {
  assert.deepEqual(calculateTaskSummary([], '2026-09-22'), {
    active: 0,
    completed: 0,
    overdue: 0,
  })
})

test('calculateTaskSummary: today is not overdue and completed is excluded', () => {
  const result = calculateTaskSummary(
    [
      { status: 'В планах', dueDate: '2026-09-22' },
      { status: 'Завершено', dueDate: '2026-09-20' },
      { status: 'В процессе', dueDate: '2026-09-21' },
      { status: 'В планах', dueDate: null },
    ],
    '2026-09-22',
  )
  assert.deepEqual(result, { active: 3, completed: 1, overdue: 1 })
})

// 2. Runtime-валидация POST /api/tasks: нормализация, отказ на owner_id и проверка полей
test('parseCreateTask: normalizes valid payload and strips unknown fields', () => {
  const parsed = parseCreateTask({
    tagId: '  study  ',
    title: '  Сдать ЛР 9  ',
    description: '  Подключить Node к Supabase  ',
    status: 'В процессе',
    dueDate: '2026-12-20',
    priority: 'горит',
    extraUnknown: 'ignored',
  })
  assert.deepEqual(parsed, {
    tagId: 'study',
    title: 'Сдать ЛР 9',
    description: 'Подключить Node к Supabase',
    status: 'В процессе',
    dueDate: '2026-12-20',
    priority: 'горит',
  })
})

test('parseCreateTask: rejects owner_id in request body with 400', () => {
  assert.throws(
    () =>
      parseCreateTask({
        owner_id: '00000000-0000-0000-0000-000000000001',
        tagId: 'study',
        title: 'Чужая задача',
        description: '',
        status: 'В планах',
        dueDate: '2026-12-20',
        priority: 'средний',
      }),
    (err: unknown) =>
      err instanceof HttpError &&
      err.status === 400 &&
      err.code === 'VALIDATION_ERROR' &&
      Boolean(err.fields?.owner_id),
  )
})

test('parseCreateTask: requires description when status is completed', () => {
  assert.throws(
    () =>
      parseCreateTask({
        tagId: 'study',
        title: 'Готовая задача',
        description: '   ',
        status: 'Завершено',
        dueDate: '2026-12-20',
        priority: 'не горит',
      }),
    (err: unknown) =>
      err instanceof HttpError &&
      err.status === 400 &&
      Boolean(err.fields?.description),
  )
})

// 3. Валидация диапазона дат GET /api/summary
test('parseDateRange: validates ISO dates and from <= to', () => {
  const ok = parseDateRange(
    { from: '2026-01-01', to: '2026-12-31' },
    '2026-12-16',
  )
  assert.deepEqual(ok, {
    from: '2026-01-01',
    to: '2026-12-31',
    today: '2026-12-16',
  })

  assert.throws(
    () => parseDateRange({ from: '2026-12-31', to: '2026-01-01' }),
    (err: unknown) => err instanceof HttpError && err.status === 400,
  )

  assert.throws(
    () => parseDateRange({ from: '2026-02-31' }),
    (err: unknown) => err instanceof HttpError && err.status === 400,
  )
})

// 4. Маппинг ошибок PostgreSQL/Supabase
test('mapSupabaseError: maps 23505 -> 409, 23503/23514 -> 400, unknown -> 500', () => {
  assert.equal(mapSupabaseError({ code: '23505' }).status, 409)
  assert.equal(mapSupabaseError({ code: '23503' }).status, 400)
  assert.equal(mapSupabaseError({ code: '23514' }).status, 400)
  assert.equal(mapSupabaseError({ code: '08006', message: 'connection failed' }).status, 500)
})

// Вспомогательная in-memory фабрика для проверки HTTP-маршрутов, RLS-изоляции,
// пагинации (> 1 страницы) и параллельных контекстов пользователей A и B
function createFakeDeps() {
  const tokenToUser = new Map<string, string>([
    ['token-a', 'user-a'],
    ['token-b', 'user-b'],
  ])

  const store: TaskRow[] = [
    // Пользователь A: 3 задачи (при pageSize=2 проверяет чтение 2 страниц!)
    {
      id: 'a-1',
      owner_id: 'user-a',
      tag_id: 'study',
      title: 'Задача A1',
      description: '',
      status: 'В планах',
      due_date: '2020-01-01',
      priority: 'горит',
      created_at: '2026-01-01T00:00:00Z',
      tags: { id: 'study', name: 'Учёба' },
    },
    {
      id: 'a-2',
      owner_id: 'user-a',
      tag_id: 'study',
      title: 'Задача A2',
      description: 'Сделано',
      status: 'Завершено',
      due_date: '2020-01-02',
      priority: 'средний',
      created_at: '2026-01-02T00:00:00Z',
      tags: { id: 'study', name: 'Учёба' },
    },
    {
      id: 'a-3',
      owner_id: 'user-a',
      tag_id: 'work',
      title: 'Задача A3',
      description: '',
      status: 'В процессе',
      due_date: '2099-01-01',
      priority: 'не горит',
      created_at: '2026-01-03T00:00:00Z',
      tags: { id: 'work', name: 'Работа' },
    },
    // Пользователь B: 1 задача
    {
      id: 'b-1',
      owner_id: 'user-b',
      tag_id: 'home',
      title: 'Задача B1',
      description: 'Готово',
      status: 'Завершено',
      due_date: '2026-05-01',
      priority: 'средний',
      created_at: '2026-01-04T00:00:00Z',
      tags: { id: 'home', name: 'Дом' },
    },
  ]

  let seq = 10

  const deps: AppDependencies = {
    frontendOrigin: 'http://localhost:5173',
    summaryPageSize: 2,
    verifyToken: async (token: string) => {
      const userId = tokenToUser.get(token)
      return userId ? { userId } : null
    },
    createUserClient: (token: string) => {
      const currentUserId = tokenToUser.get(token)
      const client = {
        from(table: string) {
          assert.equal(table, 'tasks')
          return {
            insert(payload: {
              owner_id: string
              tag_id: string
              title: string
              description: string
              status: TaskRow['status']
              due_date: string
              priority: TaskRow['priority']
            }) {
              return {
                select() {
                  return {
                    async single() {
                      // Имитация RLS WITH CHECK (owner_id = auth.uid())
                      if (payload.owner_id !== currentUserId) {
                        return { data: null, error: { code: '42501', message: 'RLS violation' } }
                      }
                      const created: TaskRow = {
                        id: `created-${++seq}`,
                        owner_id: payload.owner_id,
                        tag_id: payload.tag_id,
                        title: payload.title,
                        description: payload.description,
                        status: payload.status,
                        due_date: payload.due_date,
                        priority: payload.priority,
                        created_at: new Date().toISOString(),
                        tags: { id: payload.tag_id, name: 'Учёба' },
                      }
                      store.push(created)
                      return { data: created, error: null }
                    },
                  }
                },
              }
            },
            select() {
              let minDate: string | undefined
              let maxDate: string | undefined
              const builder = {
                order() {
                  return builder
                },
                gte(_col: string, val: string) {
                  minDate = val
                  return builder
                },
                lte(_col: string, val: string) {
                  maxDate = val
                  return builder
                },
                async range(from: number, to: number) {
                  // Небольшая асинхронная задержка для проверки параллельных запросов A и B
                  await new Promise((r) => setTimeout(r, 5))
                  // Имитация RLS SELECT (только строки текущего пользователя)
                  const filtered = store.filter((row) => {
                    if (row.owner_id !== currentUserId) return false
                    if (minDate && row.due_date < minDate) return false
                    if (maxDate && row.due_date > maxDate) return false
                    return true
                  })
                  return {
                    data: filtered.slice(from, to + 1).map((r) => ({
                      status: r.status,
                      due_date: r.due_date,
                    })),
                    error: null,
                  }
                },
              }
              return builder
            },
          }
        },
      }
      return client as unknown as SupabaseClient
    },
  }

  return deps
}

// 5. Интеграционные HTTP-проверки Express-приложения
test('HTTP endpoints: health, 401 auth, 201 create, 400 owner_id, 200 paginated summary, parallel A/B', async () => {
  const app = createApp(createFakeDeps())
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })

  try {
    const { port } = server.address() as AddressInfo
    const baseUrl = `http://127.0.0.1:${port}`

    // Публичный health
    const healthRes = await fetch(`${baseUrl}/api/health`)
    assert.equal(healthRes.status, 200)
    assert.deepEqual(await healthRes.json(), { status: 'ok' })

    // Удалённый маршрут ЛР 8 → 404
    const oldRouteRes = await fetch(`${baseUrl}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [] }),
    })
    assert.equal(oldRouteRes.status, 404)

    // Без токена POST и GET → 401
    const noAuthPost = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    assert.equal(noAuthPost.status, 401)

    const noAuthGet = await fetch(`${baseUrl}/api/summary`)
    assert.equal(noAuthGet.status, 401)

    // Неверный токен → 401 без stack trace
    const badTokenRes = await fetch(`${baseUrl}/api/summary`, {
      headers: { Authorization: 'Bearer random-invalid-token' },
    })
    assert.equal(badTokenRes.status, 401)
    const badTokenText = await badTokenRes.text()
    assert.ok(!badTokenText.includes('stack'))

    // Попытка передать owner_id в body → 400
    const spoofRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-b',
      },
      body: JSON.stringify({
        owner_id: 'user-a',
        tagId: 'study',
        title: 'Подмена владельца',
        description: '',
        status: 'В планах',
        dueDate: '2026-12-25',
        priority: 'средний',
      }),
    })
    assert.equal(spoofRes.status, 400)

    // Успешное создание задачи от имени B → 201 с owner_id = user-b
    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-b',
      },
      body: JSON.stringify({
        tagId: 'study',
        title: '  Новая задача B  ',
        description: 'Описание',
        status: 'В планах',
        dueDate: '2099-12-25',
        priority: 'средний',
      }),
    })
    assert.equal(createRes.status, 201)
    const createdBody = (await createRes.json()) as { data: TaskRow }
    assert.equal(createdBody.data.owner_id, 'user-b')
    assert.equal(createdBody.data.title, 'Новая задача B')

    // Параллельные запросы сводки A и B: контексты не смешиваются, пагинация A читает все 3 строки
    const [summaryARes, summaryBRes] = await Promise.all([
      fetch(`${baseUrl}/api/summary`, {
        headers: { Authorization: 'Bearer token-a' },
      }),
      fetch(`${baseUrl}/api/summary`, {
        headers: { Authorization: 'Bearer token-b' },
      }),
    ])
    assert.equal(summaryARes.status, 200)
    assert.equal(summaryBRes.status, 200)

    assert.deepEqual(await summaryARes.json(), {
      data: { active: 2, completed: 1, overdue: 1 },
    })
    assert.deepEqual(await summaryBRes.json(), {
      data: { active: 1, completed: 1, overdue: 0 },
    })
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()))
    })
  }
})
