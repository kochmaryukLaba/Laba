import test from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { calculateTaskSummary } from './summary.js'
import { createApp } from './index.js'

// 1. Проверка пустого набора: все счётчики равны 0
test('empty task list', () => {
  assert.deepEqual(calculateTaskSummary([], '2026-09-22'), {
    active: 0,
    completed: 0,
    overdue: 0,
  })
})

// 2. Граничный тест просрочки с фиксированной датой today:
// сегодня (2026-09-22), завершённые и задачи без срока (null) не считаются просроченными
test('today is not overdue and completed is excluded', () => {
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

// 3. Проверка HTTP-входа на реальном Express-приложении (порт 0 — свободный порт ОС):
// GET /api/health → 200, валидный POST → 200, неверные поля и битый JSON → 400, чужой kind/путь → 404
test('HTTP endpoints: health, valid 200, invalid 400, unknown 404', async () => {
  const app = createApp()
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })

  try {
    const { port } = server.address() as AddressInfo
    const baseUrl = `http://127.0.0.1:${port}`

    const healthRes = await fetch(`${baseUrl}/api/health`)
    assert.equal(healthRes.status, 200)
    assert.deepEqual(await healthRes.json(), { status: 'ok' })

    const okRes = await fetch(`${baseUrl}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          { status: 'В планах', dueDate: '2020-01-01' },
          { status: 'Завершено', dueDate: '2020-01-01' },
        ],
      }),
    })
    assert.equal(okRes.status, 200)
    assert.deepEqual(await okRes.json(), {
      data: { active: 1, completed: 1, overdue: 1 },
    })

    const badFieldsRes = await fetch(`${baseUrl}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ status: 'unknown', dueDate: '2026-09-22' }],
      }),
    })
    assert.equal(badFieldsRes.status, 400)
    const badFieldsBody = (await badFieldsRes.json()) as {
      error?: { code?: string }
    }
    assert.equal(badFieldsBody.error?.code, 'VALIDATION_ERROR')

    const badJsonRes = await fetch(`${baseUrl}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    })
    assert.equal(badJsonRes.status, 400)
    const badJsonBody = (await badJsonRes.json()) as {
      error?: { code?: string }
    }
    assert.equal(badJsonBody.error?.code, 'INVALID_JSON')

    const badKindRes = await fetch(`${baseUrl}/api/summary/other`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [] }),
    })
    assert.equal(badKindRes.status, 404)

    const notFoundRes = await fetch(`${baseUrl}/api/unknown-route`)
    assert.equal(notFoundRes.status, 404)
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()))
    })
  }
})