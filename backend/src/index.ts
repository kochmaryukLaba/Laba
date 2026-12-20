import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createRequireUser, type AuthLocals, type TokenVerifier } from './auth.js'
import { HttpError } from './errors.js'
import {
  createAuthClient,
  createUserClient,
  loadBackendConfig,
  loadLocalEnvIfExists,
  type BackendConfig,
} from './supabase.js'
import {
  calculateTaskSummary,
  loadAllTasksForSummary,
  parseDateRange,
} from './summary.js'
import { createTaskInSupabase, parseCreateTask } from './tasks.js'

export type AppDependencies = {
  frontendOrigin: string
  verifyToken: TokenVerifier
  createUserClient: (token: string) => SupabaseClient
  summaryPageSize?: number
}

export function createProductionDependencies(config: BackendConfig): AppDependencies {
  const authClient = createAuthClient(config)
  return {
    frontendOrigin: config.frontendOrigin,
    verifyToken: async (token: string) => {
      const { data, error } = await authClient.auth.getUser(token)
      if (error || !data.user) return null
      return { userId: data.user.id }
    },
    createUserClient: (token: string) => createUserClient(config, token),
  }
}

export function createApp(deps: AppDependencies) {
  const app = express()
  const requireUser = createRequireUser(deps.verifyToken)

  // CORS разрешает браузеру читать ответ с другого origin и отправлять Authorization header,
  // но НЕ является авторизацией (проверку личности выполняет requireUser через getUser)
  app.use(
    cors({
      origin: deps.frontendOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
    }),
  )

  // Разбирает JSON-тело в request.body и защищает сервер лимитом 100kb
  app.use(express.json({ limit: '100kb' }))

  // Публичная проверка доступности процесса: не требует Authorization и не возвращает секреты
  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' })
  })

  // Создание основной сущности (React → Node → Supabase под RLS)
  app.post(
    '/api/tasks',
    requireUser,
    async (request, response: express.Response<unknown, AuthLocals>) => {
      const input = parseCreateTask(request.body)
      const { token, userId } = response.locals.auth
      const supabase = deps.createUserClient(token)
      const data = await createTaskInSupabase(supabase, userId, input)
      response.status(201).json({ data })
    },
  )

  // Личная сводка по БД: сервер сам читает разрешённые RLS строки и вызывает calculateTaskSummary
  app.get(
    '/api/summary',
    requireUser,
    async (request, response: express.Response<unknown, AuthLocals>) => {
      const range = parseDateRange(request.query as Record<string, unknown>)
      const { token } = response.locals.auth
      const supabase = deps.createUserClient(token)
      const items = await loadAllTasksForSummary(supabase, range, deps.summaryPageSize)
      const data = calculateTaskSummary(items, range.today)
      response.status(200).json({ data })
    },
  )

  // Обработчик 404: ставится строго ПОСЛЕ всех известных маршрутов и ДО error handler
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден' },
    })
  })

  // Общий обработчик ошибок (4 аргумента обязательны для Express):
  // единый JSON { error: { code, message, fields? } } без stack trace клиенту
  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof HttpError) {
        return response.status(error.status).json({
          error: {
            code: error.code,
            message: error.message,
            ...(error.fields ? { fields: error.fields } : {}),
          },
        })
      }

      if (
        error &&
        typeof error === 'object' &&
        'type' in error &&
        (error as { type?: unknown }).type === 'entity.parse.failed'
      ) {
        return response.status(400).json({
          error: {
            code: 'INVALID_JSON',
            message: 'Некорректный JSON в теле запроса',
          },
        })
      }

      if (
        error &&
        typeof error === 'object' &&
        'type' in error &&
        (error as { type?: unknown }).type === 'entity.too.large'
      ) {
        return response.status(413).json({
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Тело запроса превышает допустимый размер',
          },
        })
      }

      console.error(error)
      return response.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Ошибка сервера' },
      })
    },
  )

  return app
}

// Запускаем listen только при прямом запуске файла (при импорте в тестах сервер поднимается отдельно)
const isMain =
  process.argv[1] !== undefined &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])

if (isMain) {
  loadLocalEnvIfExists()
  const config = loadBackendConfig()
  const app = createApp(createProductionDependencies(config))
  app.listen(config.port, config.host, () => {
    console.log(`API is listening on ${config.host}:${config.port}`)
  })
}
