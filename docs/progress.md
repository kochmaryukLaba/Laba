# Прогресс

ЛР1 — старт проекта
- Создан проект React + TypeScript + Vite
- Заменён стартовый экран на Task Tracker (заголовок, описание, заглушка списка)
- Проверена сборка: `npm run build` проходит без ошибок

ЛР2 — страницы и навигация
- Добавлен React Router (`react-router`), подключён `BrowserRouter` в `main.tsx`
- Описан тип `Task` и создан массив из пяти демонстрационных записей (`types/task.ts`, `data/tasks.ts`)
- Создан переиспользуемый компонент `TaskCard` с типизированными props
- Собраны страницы: список задач (`TasksPage`), подробности по `:id` (`TaskDetailsPage`), заглушка создания (`NewTaskPage`), неизвестный адрес (`NotFoundPage`)
- Создан общий `AppLayout` с навигацией (`NavLink`) и `Outlet`
- Настроены маршруты в `App.tsx`: `/`, `/tasks`, `/tasks/:id`, `/tasks/new`, `*`
- Проверены сценарии: прямое открытие карточки, пустой список, переходы по `Tab`, отсутствие полной перезагрузки страницы при навигации
- Проверена сборка: `npm run build` и `npm run preview` проходят без ошибок

ЛР3 — формы и локальное состояние приложения
- Список задач поднят в состояние `App` (`useState` с копией `data/tasks.ts`), функции `createTask`, `updateTask`, `deleteTask` меняют массив без мутаций (spread / map / filter)
- Тип `TaskDraft = Omit<Task, 'id'>`; id создаётся через `crypto.randomUUID()` только при создании
- Переиспользуемая форма `components/TaskForm.tsx` с отдельным черновиком, `noValidate`, единым сообщением об ошибке, кнопками `submit` и `button` (отмена)
- Проверки: название 3–100 символов, обязательный срок, предметное правило — завершённая задача должна иметь непустое описание результата (просроченный срок допустим)
- Страницы: `NewTaskPage` (создание → карточка новой записи), `EditTaskPage` (`/tasks/:id/edit`, `key={task.id}`, id сохраняется), удаление с `window.confirm` в `TaskDetailsPage`
- Фильтр по статусу в `TasksPage` с кнопкой «Сбросить фильтр»; пустые состояния «Задач пока нет» и «Нет задач с выбранным статусом»
- В общем layout пояснение о временном хранении; маршрут `/` перенаправляет на `/tasks`

Проверки ЛР3 (в одном сеансе браузера, без обновления до последнего пункта):
1. Создать задачу, открыть её карточку, вернуться к списку.
2. Изменить несколько полей и статус — изменения видны в карточке и списке.
3. Внести изменения и нажать «Отмена» — запись не меняется.
4. Пустое название / из пробелов, без срока, статус «Завершено» с пустым описанием — видна ошибка, поля не очищаются.
5. Переключить фильтр, получить «Нет задач с выбранным статусом», сбросить фильтр.
6. Отменить удаление, затем подтвердить; открыть адрес удалённой записи и неизвестный адрес редактирования — «Задача не найдена».
7. Удалить все записи — «Задач пока нет», создать новую.
8. Открыть редактирование разных записей — поля соответствуют выбранному id.
9. Обновить страницу — демонстрационный набор восстановлен.

ЛР4 — загрузка справочника по HTTP
- Справочник тегов: `frontend/public/demo/tags.json` (id: study, work, home, health, personal), в браузере доступен по адресу `/demo/tags.json`
- Тип варианта: `frontend/src/types/tag.ts`; в `Task.tag` теперь хранится id тега, а не отображаемое имя
- Демонстрационные задачи (`frontend/src/data/tasks.ts`) переведены на id: «Учёба» → `study`, «Жизнь» → `personal`
- HTTP-сервис `frontend/src/services/tags.ts`: `fetch` с `cache: 'no-store'`, проверка `response.ok`, разбор ответа как `unknown`, проверка структуры (`isTag`, `parseTags`) и уникальности id
- Хук `frontend/src/hooks/useTags.ts`: состояния loading / error / success, `AbortController` и флаг `active` в очистке эффекта, `retry` через счётчик `attempt`
- `TaskForm`: текстовое поле тега заменено на `select` с вариантами из справочника; сообщения о загрузке, ошибке, пустом справочнике и неизвестном теге; кнопка «Повторить»; сохранение блокируется `canSave` и в `handleSubmit`, и через `disabled`
- Основные задачи по-прежнему живут в состоянии `App` и после перезагрузки страницы возвращаются к демонстрационному набору

Проверки ЛР4 (DevTools → Network, фильтр `tags.json`, Disable cache):
1. Создание задачи: виден GET `/demo/tags.json` со статусом 200 и массивом в Response; выбрать тег, сохранить, открыть редактирование — выбран тот же id.
2. Медленная сеть (Slow 4G): уйти к списку и снова открыть форму — видно «Загружаем теги…», кнопка «Сохранить» недоступна, остальные поля работают.
3. Offline перед открытием формы: появляется ошибка и «Повторить»; ввести название, вернуть Online, нажать «Повторить» — название сохранилось.
4. Временно изменить `tagsUrl` на несуществующий файл: ошибка (HTTP 404 или ошибка разбора JSON, если Vite вернул HTML). Путь вернуть.
5. Заменить содержимое `tags.json` на `[]`: сообщение «Тегов пока нет. Сохранение недоступно.» Вернуть массив и нажать «Повторить».
6. Объект вместо массива, числовой `id`, отсутствующий `name` — «Неверная структура справочника тегов.»; повторяющийся `id` — «В справочнике повторяются идентификаторы.»
7. Медленная сеть: открыть форму и сразу уйти к списку — отменённый запрос не меняет другую страницу.
8. Убрать тег `personal` из JSON и открыть редактирование задачи с этим тегом — показан «Текущий код: personal», сообщение о выборе доступного тега, сохранение заблокировано. JSON восстановить.
9. Исходный JSON и обычная сеть: CRUD, отмена, фильтр по статусу работают; смена тега с последующей отменой не меняет запись.
10. `npm run build` и `npm run preview`: файл `dist/demo/tags.json` есть в сборке, форма загружает справочник.

ЛР5 — схема данных и справочник в Supabase

Схема (миграция `supabase/migrations/202611081815_initial_schema.sql`):

| Таблица | Назначение | Ключ | Связь | Доступ |
|---|---|---|---|---|
| `public.tags` | справочник тегов задач | PK `id text` (study, work, home, health, personal), `name` unique | — | публичный: `anon` и `authenticated` только SELECT |
| `public.tasks` | личные задачи пользователя | PK `id uuid` | FK `owner_id` → `auth.users(id)`, FK `tag_id` → `tags(id)` | личная: RLS включён, прав и политик нет до ЛР 6 |

Ограничения: `NOT NULL` на обязательных полях; `CHECK` — непустые `id`/`name` без пробелов по краям, длина `title` 3–100, `status` ∈ {В планах, В процессе, Завершено}, `priority` ∈ {не горит, средний, горит}. Поле `tag` во frontend соответствует `tag_id` в БД.

Порядок применения (Supabase Dashboard → SQL Editor):
1. Выполнить целиком `supabase/migrations/202611081815_initial_schema.sql`.
2. Выполнить `supabase/seed.sql` (UPSERT, повторный запуск не создаёт новых id).
3. Table Editor: `tags` — 5 строк, `tasks` — пусто.

Frontend:
- Установлен клиент: `npm install @supabase/supabase-js` (меняет `package.json` и `package-lock.json`)
- `frontend/.env.example` — образец переменных `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`; реальные значения только в `frontend/.env.local` (не в Git)
- `frontend/src/lib/supabase.ts` — единый клиент, при отсутствии переменных выбрасывает ошибку настройки
- `frontend/src/services/tags.ts` — `getTags` читает `tags` (`select('id, name')`, `order('name')`, `abortSignal`), `parseTags` из ЛР 4 сохранён
- В форме добавлена кнопка «Обновить справочник» (`type="button"`, вызывает `retry`, черновик не стирается)
- `frontend/public/demo/tags.json` удалён — больше не источник данных
- Основные задачи по-прежнему локальные (состояние `App`)

Проверки ЛР5:
1. Чтение: открыть форму, в Network найти запрос к `https://<проект>.supabase.co/rest/v1/tags?select=id,name&order=name.asc` — ответ содержит 5 тегов. Создать задачу, открыть редактирование — в `tag` хранится id, в списке показывается name.
2. Ошибка: временно заменить `'tags'` на `'tagz'` в `getTags` — форма показывает ошибку и «Повторить». Вернуть имя.
3. Пустой результат: в SQL Editor `delete from public.tags;` → «Обновить справочник»/«Повторить» — сообщение «Тегов пока нет». Выполнить `seed.sql` снова и нажать «Повторить» без перезагрузки.
4. Изменение имени: `update public.tags set name = 'Учебные задачи' where id = 'study';` → «Обновить справочник» — новое имя при прежнем id, черновик сохранён. Затем вернуть: `update public.tags set name = 'Учёба' where id = 'study';`.
5. Запрет записи: временно выполнить из frontend `supabase.from('tags').insert({ id: 'test', name: 'Тест' })` — ошибка доступа (42501 / permission denied), строка не появляется. `supabase.from('tasks').select('*')` — ошибка доступа, личные строки не читаются. Проверочный код удалить до коммита.
6. Конфигурация: без `.env.local` приложение показывает ошибку «Не настроены переменные Supabase в .env.local»; после возврата файла запускается.
7. `npm run build` проходит с проверкой TypeScript; `npm run preview` — форма читает Supabase.
8. Git видит миграцию, seed, клиент, сервис, `package.json`, lock-файл и `.env.example`, но не видит `.env.local`.

ЛР6 — авторизация и сохранение личных записей

Настройки Auth (Шаг 1):
- Вход по email и паролю: разрешён (`external.email = true`, `disable_signup = false`).
- Подтверждение email: включено (`Confirm email = ON`, `mailer_autoconfirm = false`) — после `signUp` без сессии форма показывает инструкцию проверить почту.
- Локальный URL Vite: `http://localhost:5173` (указать в Supabase Dashboard → Authentication → URL Configuration → Site URL / Redirect URLs).

Модель доступа (Шаги 2–3, миграция `supabase/migrations/202612090001_tasks_owner_policies.sql`):
- `public.tags`: читают все (`anon` и `authenticated` — только `SELECT`, без записи).
- `public.tasks`: `anon` не имеет прав; `authenticated` имеет `SELECT`, `INSERT`, `UPDATE`, `DELETE` только для своих строк (`owner_id = auth.uid()`), `owner_id` заполняется значением по умолчанию `auth.uid()`, для каждой операции создана отдельная RLS-политика (`tasks select own`, `tasks insert own`, `tasks update own`, `tasks delete own`).

Порядок применения новой миграции:
1. Открыть Supabase Dashboard → SQL Editor того же проекта (миграцию ЛР 5 не изменять).
2. Выполнить целиком `supabase/migrations/202612090001_tasks_owner_policies.sql`.
3. Проверить: RLS на `public.tasks` включён, у `anon` прав на `tasks` нет, у `authenticated` — `SELECT`, `INSERT`, `UPDATE`, `DELETE` и 4 политики владельца; `public.tags` по-прежнему читается без входа.

Frontend (Шаги 4–10):
- `frontend/src/hooks/useAuth.ts`: состояния `checking` / `guest` / `authenticated`, синхронный callback `onAuthStateChange`, начальный `getSession()` без перезаписи более свежего события, `subscription.unsubscribe()` при размонтировании.
- `frontend/src/pages/AuthPage.tsx`: режимы «Вход» и «Регистрация», `email` / `password` / `pending` / `error` / `message`, `signUp` с `emailRedirectTo: window.location.origin` (при отсутствии `data.session` выводит инструкцию проверить почту), `signInWithPassword` с сохранением email при ошибке.
- `frontend/src/components/RequireAuth.tsx`: `Outlet`, ожидание при `checking`, редирект на `/auth` при `guest` с `state={{ from: location.pathname }}`.
- `frontend/src/app/AppLayout.tsx`: отображение email текущего пользователя и кнопка «Выйти» (`supabase.auth.signOut({ scope: 'local' })`).
- `frontend/src/services/tasks.ts`: `TaskRow`, `taskColumns`, `fromRow` / `toWrite`, `getTasks`, `createTask`, `updateTask`, `deleteTask` с `.overrideTypes<..., { merge: false }>()`.
- `frontend/src/App.tsx`: убран `initialTasks`, загрузка задач зависит от `session.user.id`, при выходе и смене пользователя список очищается сразу; после `create` / `update` / `delete` выполняется повторная загрузка списка.
- `TasksPage`, `NewTaskPage`, `EditTaskPage`, `TaskDetailsPage`, `TaskForm`: асинхронные контракты (`Promise<string>` / `Promise<void>`), `loading`, `pending`, `submitError`, `deleteError`, блокировка повторной отправки без потери черновика.

Маршруты:
- `/auth` — публичный (авторизованный пользователь перенаправляется на `/tasks`).
- За `RequireAuth`: `/` → `/tasks`, `/tasks`, `/tasks/new`, `/tasks/:id`, `/tasks/:id/edit`.
- `*` — `NotFoundPage`.

Сценарий проверки двух аккаунтов A и B (Шаг 11 — выполняется вручную с реальными учётными записями, пароли в Git не сохраняются):
1. Войти как A, создать 2 записи, обновить страницу, изменить одну, записать `id`.
2. Выйти (список очищается, `/tasks/:id` ведёт на `/auth`), войти снова как A — изменения сохранены.
3. Войти как B (список A не виден), создать запись B, обновить страницу.
4. Временно из сессии B проверить: `select` по `owner_id` A → пусто; `update`/`delete` по `id` A → чужая строка не меняется; `insert` с `owner_id` A → отказ `WITH CHECK`. Удалить проверочный код.
5. Вернуться к A — его записи не изменены, запись B не видна.





ЛР7 — полный CRUD, связи и поиск

Предметная модель и связь:
- Основная таблица: `public.tasks`, связанная таблица (публичный справочник): `public.tags`.
- Новая миграция `supabase/migrations/202612120001_tasks_fk_and_indexes.sql`:
  - Явно закреплён внешний ключ `tasks_tag_id_fkey` (`ON UPDATE CASCADE ON DELETE RESTRICT`) — тег является справочником и не удаляется через UI; при попытке удалить используемый тег в БД сработает ограничение `RESTRICT`.
  - Добавлены индексы `tasks_owner_status_idx (owner_id, status)` и `tasks_tag_id_idx (tag_id)` для поддержки фильтрации.

Сервис и типы (`frontend/src/types/task.ts`, `frontend/src/services/tasks.ts`):
- В `Task` добавлено поле `tagName: string` (`TaskDraft = Omit<Task, 'id' | 'tagName'>`).
- Описаны `TaskFilters` (`query`, `status`, `tagId`), `emptyTaskFilters` и `hasActiveTaskFilters`.
- `taskColumns` расширен вложенным select `tags(id, name)`; `fromRow` явно проверяет наличие `row.tags` и преобразует `tags.name` в `task.tagName` без повторных запросов к справочнику на карточках.
- `getTasks(filters)` применяет к запросу Supabase `.ilike('title', `%${query}%`)` (длина строки ограничена 100 символами; `%` и `_` работают как шаблоны LIKE), `.eq('status', filters.status)` и `.eq('tag_id', filters.tagId)`.
- `updateTask` возвращает обновлённую запись через `.select(taskColumns).single()`, после `createTask` / `updateTask` / `deleteTask` выполняется повторная загрузка списка из БД.

Интерфейс фильтров и пустые состояния:
- `frontend/src/components/TaskFiltersForm.tsx`: локальный черновик фильтров, применение по кнопке «Применить», сброс через `emptyTaskFilters` по кнопке «Сбросить», индикация `pending`.
- `frontend/src/pages/TasksPage.tsx`: разделены состояния «Загружаем задачи…», ошибка с кнопкой «Повторить», пустая коллекция («Задач пока нет» + ссылка на `/tasks/new`) и отсутствие совпадений при активных фильтрах («Совпадений не найдено» + кнопка «Сбросить фильтры»). При повторной загрузке с фильтрами список приглушается (`task-list--loading`).
- `TaskCard` и `TaskDetailsPage` отображают `task.tagName` напрямую из результата объединённого запроса.

Проверки ЛР7:
1. Создать записи с разными статусами и тегами.
2. Применить поиск по тексту, фильтр по статусу, фильтр по тегу и их сочетание.
3. Получить состояние «Совпадений не найдено», затем нажать «Сбросить» — список восстанавливается.
4. Обновить запись, перейти на карточку и перезагрузить страницу (F5) — изменения и название тега сохраняются.
5. Отключить сеть (Offline в DevTools) во время сохранения: текст формы остаётся, `pending` сбрасывается, после включения сети повторная отправка работает.
6. Быстро нажать «Сохранить» дважды — создаётся одна строка.
7. Проверить удаление задачи и перезагрузку; убедиться, что используемый тег защищён `ON DELETE RESTRICT`.
8. Проверить под аккаунтом B доступ к записям аккаунта A — чужие записи не читаются и не изменяются.
ЛР8 — Node API и экран сводки

Backend (`backend/`):
- Создан отдельный npm-пакет (ESM, `"type": "module"`) с зависимостями `express`, `cors`, `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/cors` и lock-файлом `backend/package-lock.json`.
- Настроены `backend/tsconfig.json` (`strict: true`, `module: NodeNext`, `outDir: dist`) и скрипты `dev`, `typecheck`, `build`, `start`, `test`.
- `backend/src/summary.ts`: типы `SummaryTask`, `TaskSummary`, класс `HttpError`, runtime-валидатор `parseSummaryBody` (проверка объекта, массива `items` до 500 элементов, допустимых статусов и календарной даты `YYYY-MM-DD` или `null`) и чистая функция `calculateTaskSummary(items, today)`.
- `backend/src/index.ts`: CORS с `FRONTEND_ORIGIN`, `express.json({ limit: '100kb' })`, `GET /api/health` (`{ status: 'ok' }`), `POST /api/summary/:kind` (`kind === 'tasks'`), fallback `404` и общий error handler (единый JSON-конверт `400` / `404` / `500` без stack trace, включая перехват ошибок разбора JSON).
- `backend/src/summary.test.ts`: тесты на `node:test` + `node:assert` для пустого набора, граничной даты просрочки и HTTP-входа (`200`, `400`, `404`).

Frontend (`frontend/`):
- В `frontend/.env.example` добавлена переменная `VITE_API_BASE_URL=http://localhost:3000`.
- `frontend/src/services/summary.ts`: `getTaskSummary(items)` отправляет `POST ${VITE_API_BASE_URL}/api/summary/tasks` только с полями `{ status, dueDate }` (без `owner_id`, email и токенов) и обрабатывает недоступность API.
- `frontend/src/pages/SummaryPage.tsx` (маршрут `/summary` под `RequireAuth`, ссылка «Сводка» в `AppLayout.tsx`): состояния `idle`, `pending`, `success` и `error`, отметка устаревшего результата при изменении списка задач.

Документация и проверки:
- Создан `docs/api.md` с контрактом маршрутов и командами проверки.
- Проверены `backend`: `npm run typecheck`, `npm test`, `npm run build`; `frontend`: `npm run build`.

ЛР9 — React, Node и Supabase в одном сценарии

Backend (`backend/`):
- Установлен `@supabase/supabase-js`, обновлён `backend/package-lock.json` и `backend/.env.example` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `FRONTEND_ORIGIN`, `PORT`).
- `backend/src/supabase.ts`: загрузка локального `.env` (`loadLocalEnvIfExists`), проверка обязательных переменных окружения при старте (`loadBackendConfig`, с запретом на `sb_secret_`), серверный `createAuthClient` без сохранения сессии и фабрика request-scoped клиента `createUserClient(config, token)` через опцию `accessToken: async () => token`.
- `backend/src/auth.ts`: middleware `createRequireUser` извлекает `Authorization: Bearer ...`, проверяет JWT через `authClient.auth.getUser(token)` и сохраняет `{ token, userId }` в `res.locals.auth` только для текущего запроса; при отсутствии или ошибке токена отдаёт `401 UNAUTHORIZED`.
- `backend/src/errors.ts`: `HttpError` с поддержкой `fields`, `mapSupabaseError` (перевод `23505` → `409`, `23503`/`23514`/`23502`/`22P02` → `400`, `42501` → `403`, остальное → `500` без раскрытия SQL).
- `backend/src/tasks.ts`: runtime-валидатор `parseCreateTask` (без `owner_id`/`id`/`created_at`; при наличии `owner_id` возвращает `400` с `fields.owner_id`; проверка длины `title`, `status`, `priority`, календарной даты `dueDate` и обязательного описания для завершённой задачи) и `createTaskInSupabase`.
- `backend/src/summary.ts`: удалён временный `parseSummaryBody` ЛР 8; добавлены `parseDateRange` (`from <= to`, ограничение длины периода) и `loadAllTasksForSummary` с постраничным чтением по 500 строк (`range(offset, offset + pageSize - 1)` до неполной страницы).
- `backend/src/index.ts`: CORS разрешает `Authorization`; удалён `POST /api/summary/:kind`; добавлены `POST /api/tasks` (`201`) и `GET /api/summary` (`200`), оба защищены `requireUser`; превышение лимита тела возвращает `413 PAYLOAD_TOO_LARGE`.
- `backend/src/summary.test.ts`: 8 тестов (чистая функция, `parseCreateTask` с отказом на `owner_id`, `parseDateRange`, `mapSupabaseError`, HTTP-проверки `health`, `401`, `404` на старый маршрут, `201`, пагинация сводки и параллельные запросы пользователей A и B без смешивания контекстов).

Frontend (`frontend/`):
- `frontend/src/lib/api.ts`: общий `apiFetch<T>` с передачей `Authorization: Bearer <accessToken>` из актуальной `Session` и класс `ApiError` (`status`, `code`, `fields`).
- `frontend/src/services/tasks.ts`: только `createTask(draft, accessToken)` переведён на `POST /api/tasks`; `getTasks`, `updateTask`, `deleteTask` продолжают прямую работу с Supabase под RLS.
- `frontend/src/services/summary.ts`: `getTaskSummary(accessToken, period)` вызывает `GET /api/summary` (без передачи массива задач из браузера).
- `frontend/src/components/TaskForm.tsx` и `frontend/src/pages/SummaryPage.tsx`: отображение `fieldErrors` при `400`, сообщение об истечении сессии и кнопка «Войти снова» при `401` (без показа токена, черновик в форме сохраняется), выбор периода `from`/`to` на странице сводки.

Сценарий проверки двух аккаунтов (A и B):
1. Без `Authorization` вызвать `POST /api/tasks` и `GET /api/summary` — оба возвращают `401`.
2. Передать случайную строку в `Authorization: Bearer ...` — `401` без stack trace.
3. Войти как A, создать задачу через форму, убедиться в DevTools → Network, что ушёл `POST http://localhost:3000/api/tasks` с `201`.
4. Перезагрузить страницу и проверить строку в Supabase (`owner_id` совпадает с A).
5. Открыть `/summary` под A, нажать «Рассчитать» (`GET /api/summary`) и сверить показатели.
6. Выйти, войти как B, создать другую задачу и получить отдельную сводку B.
7. Отправить `POST /api/tasks` с токеном B и `owner_id` пользователя A в теле — API возвращает `400`, RLS не допускает подмену.
8. Отправить запросы A и B почти одновременно — контексты не смешиваются, каждый получает только свои данные.

ЛР10 — публикация full-stack приложения

Подготовка к production:
- `backend/src/supabase.ts` и `backend/src/index.ts`: чтение и строгая проверка `PORT` (`1..65535`), привязка к `HOST` (по умолчанию `0.0.0.0`), нормализация `FRONTEND_ORIGIN` (удаление завершающего `/`), production CORS с `methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS']` и `allowedHeaders: ['Authorization', 'Content-Type']`, надёжная проверка `isMain` через `path.resolve`.
- `frontend/public/_redirects` и `frontend/vercel.json`: правила SPA fallback (`/* -> /index.html`) для корректного прямого открытия и обновления внутренних маршрутов (`/tasks/:id`, `/summary`).
- `render.yaml`: Blueprint-конфигурация для публикации `backend` (Web Service) и `frontend` (Static Site) на Render.
- `docs/deployment.md` и `README.md`: зафиксированы рабочие папки, команды сборки и запуска, runtime/build-time переменные окружения, порядок миграций Supabase, настройки Auth URLs, сценарий проверки и известные ограничения.

Проверки ЛР10 (локально перед публикацией):
- `backend`: `npm run typecheck`, `npm test` (8/8), `npm run build` — без ошибок.
- `frontend`: `npm run build` (`tsc -b && vite build`) — без ошибок.
- Проверено отсутствие `service_role`, `sb_secret_`, отладочных `console.log` и `.env`-файлов в отслеживаемых файлах Git.

Публичные ссылки и коммит ЛР10:
- Коммит публикации: `617cd0f` (https://github.com/kochmaryukLaba/Laba/commit/617cd0f)
- Frontend: https://front-2ugq.onrender.com (проверены `200` на `/` и `/tasks/123` через SPA fallback, отсутствие `localhost:3000` в бандле `/assets/index-D-MbGKzN.js`)
- Backend: https://laba-carf.onrender.com (проверены `GET /api/health` → `200 { "status": "ok" }`, `GET /api/summary` без токена → `401`, CORS `OPTIONS` для `https://front-2ugq.onrender.com` → `204`)
