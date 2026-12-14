import express from 'express'
import cors from 'cors'
import { fileURLToPath } from 'node:url'
import {
  calculateTaskSummary,
  HttpError,
  parseSummaryBody,
} from './summary.js'

export function createApp() {
  const app = express()
  // Origin фронтенда берётся из окружения, чтобы не зашивать адрес в код
  const frontendOrigin =
    process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173'

  // CORS разрешает браузеру читать ответ с другого origin, но НЕ является авторизацией
  // (не проверяет личность пользователя и не блокирует curl/Postman)
  app.use(
    cors({
      origin: frontendOrigin,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type'],
    }),
  )

  // Разбирает JSON-тело в request.body и защищает сервер лимитом 100kb
  app.use(express.json({ limit: '100kb' }))

  // Проверка доступности процесса: намеренно не возвращает переменные окружения и секреты
  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' })
  })

  // Маршрут сводки (только ЛР 8: считает по присланному набору без БД; в ЛР 9 заменится на БД)
  app.post('/api/summary/:kind', (request, response) => {
    if (request.params.kind !== 'tasks') {
      throw new HttpError(404, 'NOT_FOUND', 'Вид сводки не найден')
    }

    const items = parseSummaryBody(request.body)
    const today = new Date().toISOString().slice(0, 10)
    const data = calculateTaskSummary(items, today)
    // Успешный ответ всегда в едином конверте { data: ... }
    response.status(200).json({ data })
  })

  // Обработчик 404: ставится строго ПОСЛЕ всех известных маршрутов и ДО error handler
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден' },
    })
  })

  // Общий обработчик ошибок (4 аргумента обязательны для Express):
  // возвращает единый JSON { error: { code, message } } и никогда не отдаёт stack trace клиенту
  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof HttpError) {
        return response.status(error.status).json({
          error: { code: error.code, message: error.message },
        })
      }

      // Перехват ошибки разбора битого JSON от express.json → отдаём 400 JSON вместо HTML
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

      // Перехват превышения лимита 100kb от express.json
      if (
        error &&
        typeof error === 'object' &&
        'type' in error &&
        (error as { type?: unknown }).type === 'entity.too.large'
      ) {
        return response.status(400).json({
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Тело запроса превышает допустимый размер',
          },
        })
      }

      // Непредвиденная ошибка: детали пишем только в журнал сервера, клиенту — безопасный 500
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
  fileURLToPath(import.meta.url) === process.argv[1]

if (isMain) {
  const port = Number(process.env.PORT ?? 3000)
  const app = createApp()
  app.listen(port, () => console.log(`API: http://localhost:${port}`))
}