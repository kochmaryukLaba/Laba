# Контракт Node API (ЛР 9)

Базовый URL локально: `http://localhost:3000` (настраивается через `PORT` в `backend` и `VITE_API_BASE_URL` во `frontend`).

> **Изменение относительно ЛР 8:** временный маршрут `POST /api/summary/:kind` удалён. Браузер больше не отправляет массив задач для расчёта сводки — сервер сам загружает разрешённые RLS строки из Supabase.

---

## Авторизация

Все предметные маршруты (`/api/tasks`, `/api/summary`) защищены middleware `requireUser`:
- Заголовок: `Authorization: Bearer <access_token>` (токен берётся из актуальной сессии `useAuth` во frontend и не кэшируется отдельно).
- Сервер проверяет JWT через `authClient.auth.getUser(token)` без хранения сессии и берёт доверенный `userId` из ответа Supabase Auth.
- Для каждого HTTP-запроса создаётся отдельный request-scoped Supabase-клиент (`createUserClient(token)`) с publishable key и функцией `accessToken: async () => token`. Запросы к PostgreSQL выполняются под ролью `authenticated` и политиками RLS; `service_role` / secret key не используются.

---

## `GET /api/health`

Публичная проверка доступности процесса API. Не требует заголовка `Authorization`, не возвращает переменные окружения и секреты.

**Успешный ответ — `200 OK`:**
```json
{ "status": "ok" }
```

---

## `POST /api/tasks`

Создаёт новую задачу текущего пользователя по пути `React → Node → Supabase` под RLS.

**Заголовки:**
- `Content-Type: application/json`
- `Authorization: Bearer <access_token>`

**Тело запроса** (только редактируемые предметные поля; `owner_id`, `id` и `created_at` во входном контракте отсутствуют):
```json
{
  "tagId": "study",
  "title": "Подготовить ЛР 9",
  "description": "Подключить Node API к Supabase",
  "status": "В процессе",
  "dueDate": "2026-12-20",
  "priority": "горит"
}
```

Правила runtime-валидации:
- `owner_id` / `ownerId` в теле запроса — отказ `400 VALIDATION_ERROR` (владелец всегда берётся из `res.locals.auth.userId`).
- `tagId` — непустая строка до 50 символов (в БД дополнительно проверяется FK `tasks_tag_id_fkey`).
- `title` — после `trim()` от 3 до 100 символов (совпадает с `CHECK tasks_title_length` в БД).
- `description` — строка до 2000 символов; если `status === "Завершено"`, после `trim()` должно быть непустым.
- `status` — `"В планах" | "В процессе" | "Завершено"` (совпадает с `CHECK tasks_status_allowed`).
- `dueDate` — реальная календарная дата `YYYY-MM-DD`.
- `priority` — `"не горит" | "средний" | "горит"` (совпадает с `CHECK tasks_priority_allowed`).
- Неизвестные поля игнорируются и не копируются в объект записи.

**Успешный ответ — `201 Created`:**
```json
{
  "data": {
    "id": "uuid",
    "owner_id": "uuid",
    "tag_id": "study",
    "title": "Подготовить ЛР 9",
    "description": "Подключить Node API к Supabase",
    "status": "В процессе",
    "due_date": "2026-12-20",
    "priority": "горит",
    "created_at": "2026-12-16T16:00:00.000Z",
    "tags": { "id": "study", "name": "Учёба" }
  }
}
```

---

## `GET /api/summary`

Возвращает личную сводку по задачам текущего пользователя, загруженным из Supabase через request-scoped клиент под RLS.

**Заголовки:**
- `Authorization: Bearer <access_token>`

**Query-параметры (необязательные):**
- `from=YYYY-MM-DD` — нижняя граница `due_date` включительно.
- `to=YYYY-MM-DD` — верхняя граница `due_date` включительно (`from <= to`, длина периода не более 3660 дней).

Если `from` и `to` не заданы, учитываются все задачи текущего пользователя. Чтение из Supabase выполняется постранично (`pageSize = 500`, включительный `range`) до неполной страницы, чтобы не терять строки при превышении лимита ответа.

**Успешный ответ — `200 OK`:**
```json
{
  "data": {
    "active": 2,
    "completed": 1,
    "overdue": 1
  }
}
```
- `active` — количество задач со статусом, отличным от `"Завершено"`.
- `completed` — количество задач со статусом `"Завершено"`.
- `overdue` — количество незавершённых задач, у которых `due_date < today` (сегодняшняя дата не считается просроченной).

---

## Единый формат ошибок

Все ошибки возвращаются в формате `{ "error": { "code": "...", "message": "...", "fields": { ... } } }` (поле `fields` необязательно, stack trace никогда не отдаётся клиенту):

| HTTP | `error.code` | Когда возвращается |
|---|---|---|
| `400` | `VALIDATION_ERROR`, `INVALID_JSON` | Неверные поля тела, попытка передать `owner_id`, некорректный период `from`/`to`, битый JSON, нарушение FK/CHECK |
| `401` | `UNAUTHORIZED` | Отсутствующий, пустой или недействительный Bearer token |
| `403` | `FORBIDDEN` | Отказ политики доступа RLS (`42501`) |
| `404` | `NOT_FOUND` | Неизвестный маршрут (включая удалённый `POST /api/summary/:kind`) |
| `409` | `CONFLICT` | Конфликт ограничения уникальности БД (`23505`) |
| `413` | `PAYLOAD_TOO_LARGE` | Тело запроса превышает лимит `100kb` |
| `500` | `INTERNAL_ERROR` | Непредвиденная ошибка сервера или недоступность БД |

---

## Команды воспроизведения проверок

Автоматические проверки (`typecheck`, чистые функции, валидация, маппинг ошибок, `401`, `201`, `400` на `owner_id`, пагинация сводки и параллельные контексты A/B):
```bash
cd backend
npm run typecheck
npm test
npm run build
```

Ручные проверки собранного сервера (`npm start` при настроенном `backend/.env`):
```bash
# 1. Публичный health → 200
curl http://localhost:3000/api/health

# 2. Без Authorization → 401
curl -i http://localhost:3000/api/summary
curl -i -X POST http://localhost:3000/api/tasks -H "Content-Type: application/json" -d "{}"

# 3. Неверный токен → 401 без stack trace
curl -i http://localhost:3000/api/summary -H "Authorization: Bearer invalid-token"

# 4. Удалённый маршрут ЛР 8 → 404
curl -i -X POST http://localhost:3000/api/summary/tasks -H "Content-Type: application/json" -d "{\"items\":[]}"
```
