# Task Tracker

Учебный проект курса «React TypeScript Node и Supabase».

**Автор:** Артём, группа ФТ24ВР62ПИ1
**Тема:** Task Tracker — задачи, статусы, сроки и приоритеты.
**Сценарий:** пользователь регистрируется и входит по email и паролю, добавляет личные задачи, указывает срок, меняет статус, редактирует и удаляет записи.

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
- **Основные записи (задачи):** хранятся в Supabase (`public.tasks`) и читаются/изменяются через `frontend/src/services/tasks.ts`. Демонстрационные записи ЛР 2 (`frontend/src/data/tasks.ts`) больше не используются и не смешиваются с реальными. При выходе или смене пользователя список задач немедленно очищается.
- **Справочник тегов:** хранится в Supabase (`public.tags`), читается через `frontend/src/services/tags.ts` и `frontend/src/hooks/useTags.ts`. В задаче хранится `tag_id` (`tag` в интерфейсе), в списке и карточке показывается название.

## База данных и модель доступа
1. Создать проект Supabase.
2. В SQL Editor выполнить по порядку:
   - `supabase/migrations/202611081815_initial_schema.sql`
   - `supabase/seed.sql`
   - `supabase/migrations/202612090001_tasks_owner_policies.sql`
3. Модель доступа (RLS включён на обеих таблицах):
   - `public.tags` — читают все (`anon` и `authenticated` имеют только `SELECT`).
   - `public.tasks` — `anon` не имеет прав; `authenticated` имеет `SELECT`, `INSERT`, `UPDATE`, `DELETE` только для своих строк (`owner_id = auth.uid()`), `owner_id` заполняется значением по умолчанию `auth.uid()`, для каждой операции создана отдельная политика RLS.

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
