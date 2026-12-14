# Контракт Node API (ЛР 8)

Базовый URL локально: `http://localhost:3000` (настраивается через `PORT` в `backend` и `VITE_API_BASE_URL` во `frontend`).

> **Важно:** маршрут `POST /api/summary/:kind` существует только в рамках ЛР 8 (принимает открытый в браузере набор записей без обращения к БД и без авторизации). В ЛР 9 он будет заменён серверной сводкой по базе данных с проверкой пользователя.

---

## `GET /api/health`

Проверка доступности процесса API. Переменные окружения и секреты не возвращает.

**Успешный ответ — `200 OK`:**
```json
{ "status": "ok" }
```

---

## `POST /api/summary/:kind`

Поддерживаемое значение `:kind`: `tasks`.

**Заголовки:** `Content-Type: application/json`

**Тело запроса** (массив `items` длиной до 500 элементов; допустимые статусы: `"В планах"`, `"В процессе"`, `"Завершено"`; `dueDate`: календарная дата `YYYY-MM-DD` или `null`):
```json
{
  "items": [
    { "status": "В планах", "dueDate": "2026-09-30" },
    { "status": "Завершено", "dueDate": "2026-09-20" }
  ]
}
```

**Успешный ответ — `200 OK`:**
```json
{
  "data": {
    "active": 1,
    "completed": 1,
    "overdue": 0
  }
}
```
- `active` — количество задач со статусом, отличным от `"Завершено"`.
- `completed` — количество задач со статусом `"Завершено"`.
- `overdue` — количество незавершённых задач, у которых `dueDate !== null` и `dueDate < today` (сегодняшняя дата не считается просроченной).

**Ошибки:**
- `400 Bad Request` — ошибка структуры/полей (`VALIDATION_ERROR`), невалидный JSON (`INVALID_JSON`) или превышение лимита `100kb` (`PAYLOAD_TOO_LARGE`):
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "Проверьте поля элементов: допустимые status и dueDate (YYYY-MM-DD или null)" } }
  ```
- `404 Not Found` — неподдерживаемый `:kind` или неизвестный маршрут:
  ```json
  { "error": { "code": "NOT_FOUND", "message": "Вид сводки не найден" } }
  ```
- `500 Internal Server Error` — непредвиденная ошибка сервера (без stack trace):
  ```json
  { "error": { "code": "INTERNAL_ERROR", "message": "Ошибка сервера" } }
  ```

---

## Команды воспроизведения проверок

Автоматические проверки чистой функции и HTTP-входа (200 / 400 / 404):
```bash
cd backend
npm run typecheck
npm test
```

Ручные проверки через `curl` при запущенном `backend` (`npm run dev`):
```bash
curl http://localhost:3000/api/health
curl -X POST http://localhost:3000/api/summary/tasks -H "Content-Type: application/json" -d "{\"items\":[{\"status\":\"В планах\",\"dueDate\":\"2026-09-30\"}]}"
curl -X POST http://localhost:3000/api/summary/tasks -H "Content-Type: application/json" -d "{\"items\":[{\"status\":\"bad\",\"dueDate\":\"2026-09-30\"}]}"
curl -X POST http://localhost:3000/api/summary/other -H "Content-Type: application/json" -d "{\"items\":[]}"
```