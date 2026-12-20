# Task Tracker

Учебный проект курса «React TypeScript Node и Supabase».

**Автор:** Артём, группа ФТ24ВР62ПИ1
**Тема:** Task Tracker — задачи, статусы, сроки и приоритеты.
**Сценарий:** пользователь регистрируется и входит по email и паролю, добавляет личные задачи, указывает срок, тег, статус и приоритет, ищет и фильтрует записи в базе, редактирует и удаляет их.

## Стек
React + TypeScript + Vite (frontend), Supabase Auth + PostgreSQL + RLS (авторизация, справочник тегов и личные задачи).

## Версия Node
v24.21.0

## Запуск
Из корня скачанного проекта:
```bash
cd frontend
npm ci
npm run dev
```

По умолчанию Vite запускается на `http://localhost:5173`.

## Проверка сборки
Остановите dev через Ctrl+C. Выполните в `frontend`:
```bash
npm run build
npm run preview
```

## Текущее состояние
- **Авторизация (ЛР 6):** регистрация и вход по email и паролю на `/auth` (`frontend/src/pages/AuthPage.tsx`), восстановление сессии и подписка `onAuthStateChange` в `frontend/src/hooks/useAuth.ts`, защита маршрутов через `frontend/src/components/RequireAuth.tsx`, показ email и выход (`scope: 'local'`) в `frontend/src/app/AppLayout.tsx`.
- **Маршруты:**
  - Публичный: `/auth`.
  - Защищённые (`RequireAuth`): `/` (перенаправляет на `/tasks`), `/tasks`, `/tasks/new`, `/tasks/:id`, `/tasks/:id/edit`.
  - Неизвестный адрес: `*` (`NotFoundPage`).
- **Основные записи (задачи, ЛР 7):** хранятся в Supabase (`public.tasks`) и читаются/изменяются через `frontend/src/services/tasks.ts`. Запрос `getTasks` за один раз возвращает задачи вместе со связанным объектом `tags(id, name)` и преобразует их в `Task` с `tagName`.
- **Фильтры и пустые состояния (ЛР 7):** `TaskFiltersForm` (`frontend/src/components/TaskFiltersForm.tsx`) управляет черновиком фильтров и применяет их по кнопке «Применить» (или сбрасывает через «Сбросить»). Поиск по названию (`ilike` с шаблонами `%` и `_`), статус (`eq`) и тег (`eq`) передаются в запрос Supabase. На `TasksPage` различаются пустая коллекция («Задач пока нет»), отсутствие совпадений при активных фильтрах («Совпадений не найдено» + кнопка сброса) и ошибка загрузки (+ кнопка повтора).
- **Справочник тегов:** хранится в Supabase (`public.tags`), читается через `frontend/src/services/tags.ts` и `frontend/src/hooks/useTags.ts`. При создании/редактировании задачи форма проверяет наличие выбранного `tagId` в справочнике.

## База данных и модель доступа
1. Создать проект Supabase.
2. В SQL Editor выполнить по порядку:
   - `supabase/migrations/202611081815_initial_schema.sql`
   - `supabase/seed.sql`
   - `supabase/migrations/202612090001_tasks_owner_policies.sql`
   - `supabase/migrations/202612120001_tasks_fk_and_indexes.sql`
3. Модель доступа (RLS включён на обеих таблицах):
   - `public.tags` — публичный справочник, читают все (`anon` и `authenticated` имеют только `SELECT`), через пользовательский интерфейс не удаляется.
   - `public.tasks` — `anon` не имеет прав; `authenticated` имеет `SELECT`, `INSERT`, `UPDATE`, `DELETE` только для своих строк (`owner_id = auth.uid()`), `owner_id` заполняется значением по умолчанию `auth.uid()`, для каждой операции создана отдельная политика RLS.
4. **Внешний ключ и удаление:** `tasks_tag_id_fkey` ссылается на `public.tags(id)` с `ON UPDATE CASCADE ON DELETE RESTRICT` (используемый тег нельзя удалить из БД, пока на него ссылаются задачи). Индексы `tasks_owner_status_idx` и `tasks_tag_id_idx` ускоряют выборку по владельцу, статусу и тегу.

## Поведение при сетевой ошибке
- При ошибке сети во время создания или обновления задачи `TaskForm` сохраняет введённый черновик, сбрасывает флаг `pending` в `finally`, показывает сообщение об ошибке и позволяет повторить отправку без потери текста.
- Повторная отправка во время активного запроса заблокирована (`pending`).

## Настройка Authentication в Supabase Dashboard
1. В разделе **Authentication → Providers → Email** убедиться, что вход по email и паролю включён.
2. Подтверждение email: **включено** (`Confirm email = ON`). После регистрации без активной сессии форма показывает инструкцию проверить почту и не считает пользователя вошедшим.
3. В разделе **Authentication → URL Configuration** задать **Site URL** и добавить в **Redirect URLs** локальный адрес Vite: `http://localhost:5173`.

## Переменные окружения
Скопировать `frontend/.env.example` в `frontend/.env.local` и указать значения своего проекта (Dashboard → Connect / Settings → API Keys):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Только publishable key. Secret key, `service_role`, пароли БД и тестовых аккаунтов во frontend и в репозиторий не помещаются. После изменения `.env.local` перезапустить `npm run dev`.

## Проверка двумя аккаунтами (A и B)
1. Зарегистрировать и подтвердить аккаунты A и B.
2. Войти как A, создать две задачи, обновить страницу, изменить одну и записать её `id`.
3. Выйти — список очищается, прямой переход на `/tasks` или `/tasks/:id` перенаправляет на `/auth`. Войти снова как A — изменения на месте.
4. Войти как B — задачи A не видны. Создать задачу B и обновить страницу.
5. Временно из сессии B проверить: `select` с `owner_id` пользователя A (возвращает пусто), `update`/`delete` по `id` задачи A (чужая строка не меняется), `insert` с явно переданным `owner_id` пользователя A (отклоняется `WITH CHECK`). Удалить проверочный код.
6. Вернуться в аккаунт A — записи A не изменены, запись B не видна.
## Backend API и интеграция с Supabase (ЛР 8–9)

В проекте работают два отдельных процесса:
- **Frontend (Vite):** `http://localhost:5173`
- **Backend (Express + TypeScript + `@supabase/supabase-js`):** `http://localhost:3000`

Создание задачи (`POST /api/tasks`) и личная сводка (`GET /api/summary`) идут по пути `React → Node → Supabase`:
- Frontend передаёт `access_token` текущей сессии в заголовке `Authorization: Bearer ...`.
- Backend проверяет токен через `authClient.auth.getUser(token)` и для каждого HTTP-запроса создаёт отдельный request-scoped клиент (`accessToken: async () => token`) с publishable key, чтобы PostgreSQL применял RLS от имени `authenticated` (`auth.uid()`).
- Чтение списка, обновление и удаление задач продолжают работать напрямую с Supabase под RLS.
- Временный маршрут ЛР 8 `POST /api/summary/:kind` удалён.

### Переменные окружения (ЛР 9)
- Скопировать `backend/.env.example` в `backend/.env` (не коммитится в Git) и заполнить значения проекта Supabase:
  - `SUPABASE_URL=`
  - `SUPABASE_PUBLISHABLE_KEY=` (только publishable key; `service_role` и secret key не используются)
  - `FRONTEND_ORIGIN=http://localhost:5173`
  - `PORT=3000`
- В `frontend/.env.local` (см. `frontend/.env.example`):
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
  - `VITE_API_BASE_URL=http://localhost:3000`

### Запуск двух процессов
Терминал 1 — backend:
```bash
cd backend
npm ci
npm run dev
```

Терминал 2 — frontend:
```bash
cd frontend
npm ci
npm run dev
```

### Проверка сборки и тестов backend
```bash
cd backend
npm run typecheck
npm test
npm run build
npm start
```

Подробный контракт API, коды ошибок и команды проверки описаны в `docs/api.md`, инструкция по публикации (ЛР 10) — в `docs/deployment.md`, а сценарий проверки двух аккаунтов — в `docs/progress.md`.

## Публикация (ЛР 10)
- **Backend (Web Service):** рабочая папка `backend`, сборка `npm ci && npm run build`, запуск `npm start` (`node dist/index.js`, `0.0.0.0:$PORT`).
- **Frontend (Static Site):** рабочая папка `frontend`, сборка `npm ci && npm run build`, каталог публикации `dist`, SPA fallback `/* -> /index.html`.
- Подробные переменные окружения, настройка CORS, Supabase Auth URLs и чек-лист проверки описаны в [`docs/deployment.md`](docs/deployment.md).