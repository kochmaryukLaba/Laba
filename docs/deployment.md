# Публикация full-stack приложения (ЛР 10)

## Репозиторий и публичные адреса

- **Git-репозиторий:** https://github.com/kochmaryukLaba/Laba
- **Frontend (Static Site):** `https://<frontend-host>` *(заполнить после деплоя)*
- **Backend API (Web Service):** `https://<backend-host>` *(заполнить после деплоя)*
- **Healthcheck:** `https://<backend-host>/api/health` → `200 OK` `{ "status": "ok" }`

---

## Конфигурация сервисов

Для автоматического создания сервисов на Render в корне репозитория добавлен `render.yaml` (Blueprint). При ручной настройке используйте параметры ниже.

### 1. Backend — Web Service (Node.js)
- **Root directory:** `backend`
- **Node version:** `24` (см. `.node-version`)
- **Build command:** `npm ci && npm run build`
- **Start command:** `npm start` (`node dist/index.js`, без зависимости от `tsx`)
- **Health check path:** `/api/health`
- **Bind host & port:** `HOST` (по умолчанию `0.0.0.0`) и `PORT` (передаётся платформой, проверяется как целое `1..65535`).

**Runtime-переменные окружения (без секретов в Git):**
- `SUPABASE_URL` — URL проекта Supabase (`https://<project>.supabase.co`)
- `SUPABASE_PUBLISHABLE_KEY` — publishable key проекта (`service_role` / `sb_secret_` запрещены)
- `FRONTEND_ORIGIN` — точный origin опубликованного SPA без пути и без завершающего `/` (например, `https://<frontend-host>`)
- `PORT` — задаётся хостингом автоматически

### 2. Frontend — Static Site (Vite SPA)
- **Root directory:** `frontend`
- **Build command:** `npm ci && npm run build`
- **Publish directory:** `dist`
- **SPA fallback / rewrite:** `/* -> /index.html` (дополнительно в репозитории подготовлены `frontend/public/_redirects` и `frontend/vercel.json`)

**Build-time переменные окружения (встраиваются в клиентский JS при сборке):**
- `VITE_SUPABASE_URL` — URL проекта Supabase
- `VITE_SUPABASE_PUBLISHABLE_KEY` — publishable key проекта
- `VITE_API_BASE_URL` — базовый URL опубликованного backend без завершающего `/api` (например, `https://<backend-host>`)

> После изменения любой переменной `VITE_*` обязательна повторная сборка / redeploy frontend.

---

## База данных Supabase и миграции

Фактическая схема production-проекта воспроизводится SQL-файлами из репозитория в следующем порядке:
1. `supabase/migrations/202611081815_initial_schema.sql` — таблицы `public.tags`, `public.tasks`, `CHECK`-ограничения, включение RLS.
2. `supabase/seed.sql` — публичный справочник тегов (5 записей).
3. `supabase/migrations/202612090001_tasks_owner_policies.sql` — `owner_id` по умолчанию `auth.uid()`, права и RLS-политики владельца для `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
4. `supabase/migrations/202612120001_tasks_fk_and_indexes.sql` — внешний ключ `tasks_tag_id_fkey` (`ON UPDATE CASCADE ON DELETE RESTRICT`) и индексы `tasks_owner_status_idx`, `tasks_tag_id_idx`.

Демонстрационные личные задачи и пользователи вручную в `auth.users` не добавляются.

---

## Настройка Supabase Auth URLs

В **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://<frontend-host>`
- **Redirect URLs:**
  - `https://<frontend-host>/**`
  - `http://localhost:5173/**`

Подтверждение email (`Confirm email`) остаётся включённым.

---

## Сценарий проверки после деплоя (чистый сеанс / инкогнито)

1. Открыть публичный URL frontend и убедиться, что `GET https://<backend-host>/api/health` возвращает `200 { "status": "ok" }`.
2. Зарегистрировать новый аккаунт (при включённом Confirm email — перейти по ссылке из письма на публичный HTTPS URL) и войти.
3. Создать задачу через форму: в DevTools → Network убедиться, что ушёл `POST https://<backend-host>/api/tasks` с кодом `201`.
4. Перезагрузить страницу (`F5`), открыть карточку задачи (`/tasks/:id`) напрямую в адресной строке и обновить её ещё раз — SPA fallback возвращает приложение, данные сохраняются в Supabase.
5. Отредактировать задачу, проверить 2 фильтра на `/tasks` (например, поиск + статус/тег).
6. Открыть `/summary`, нажать «Рассчитать»: в Network виден `GET https://<backend-host>/api/summary` с кодом `200`, показатели совпадают со списком.
7. Войти вторым аккаунтом (B) — личные задачи первого аккаунта (A) не видны.
8. Удалить тестовую задачу и выйти — прямой переход на `/tasks` перенаправляет на `/auth`.
9. Повторить основной путь со смартфона или другого устройства (проверка отсутствия `localhost` в клиентской сборке и корректного HTTPS).

---

## Известные ограничения

- На бесплатном тарифе Render Web Service «засыпает» после ~15 минут неактивности; первый запрос к `/api/health`, `/api/tasks` или `/api/summary` после простоя может занять 30–50 секунд (cold start).
- Реальные `.env`, `.env.local`, секретные ключи (`service_role`, `sb_secret_`) и пароли тестовых аккаунтов в Git не хранятся.
