import { useState } from 'react'
import { getTaskSummary, type TaskSummary } from '../services/summary'
import type { Task } from '../types/task'

type SummaryPageProps = {
  tasks: Task[]
  loading: boolean
  error: string
  onRetry: () => void
}

// Три самостоятельных состояния экрана сводки: не рассчитывали (idle), загрузка (pending), результат/ошибка
type SummaryState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'success'; data: TaskSummary; signature: string }
  | { status: 'error'; message: string; signature: string }

export function SummaryPage({
  tasks,
  loading,
  error,
  onRetry,
}: SummaryPageProps) {
  const [state, setState] = useState<SummaryState>({ status: 'idle' })

  // Сигнатура текущего списка задач: если задачи изменились через CRUD,
  // прошлый результат помечается устаревшим (isStale), чтобы не вводить пользователя в заблуждение
  const tasksSignature = tasks
    .map((task) => `${task.id}:${task.status}:${task.dueDate}`)
    .join('|')

  const isStale =
    (state.status === 'success' || state.status === 'error') &&
    state.signature !== tasksSignature

  async function handleCalculate() {
    if (state.status === 'pending' || loading) return
    setState({ status: 'pending' })
    try {
      const data = await getTaskSummary(tasks)
      setState({ status: 'success', data, signature: tasksSignature })
    } catch (err: unknown) {
      setState({
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Не удалось рассчитать сводку.',
        signature: tasksSignature,
      })
    }
  }

  return (
    <section>
      <h1>Сводка по задачам</h1>
      <p>
        Задач в текущем списке: <strong>{tasks.length}</strong>
      </p>

      {loading ? (
        <p role="status">Загружаем задачи…</p>
      ) : error ? (
        <div>
          <p role="alert">{error}</p>
          <button type="button" onClick={onRetry}>
            Повторить загрузку задач
          </button>
        </div>
      ) : (
        <>
          <div className="summary-actions">
            <button
              type="button"
              disabled={state.status === 'pending'}
              onClick={() => { void handleCalculate() }}
            >
              {state.status === 'pending' ? 'Считаем…' : 'Рассчитать'}
            </button>
          </div>

          {state.status === 'idle' && (
            <p role="status">
              Сводка ещё не рассчитывалась. Нажмите «Рассчитать», чтобы отправить
              текущий список в Node API.
            </p>
          )}

          {state.status === 'pending' && (
            <p role="status">Выполняем расчёт на сервере…</p>
          )}

          {isStale && (
            <p role="status">
              Список задач изменился — показан прошлый результат. Нажмите
              «Рассчитать» для обновления.
            </p>
          )}

          {state.status === 'error' && (
            <p role="alert">{state.message}</p>
          )}

          {state.status === 'success' && (
            <div className={isStale ? 'summary-grid summary-grid--stale' : 'summary-grid'}>
              <article className="summary-stat">
                <h2>Активные</h2>
                <p className="summary-value">{state.data.active}</p>
              </article>
              <article className="summary-stat">
                <h2>Завершённые</h2>
                <p className="summary-value">{state.data.completed}</p>
              </article>
              <article className="summary-stat">
                <h2>Просроченные</h2>
                <p className="summary-value">{state.data.overdue}</p>
              </article>
            </div>
          )}
        </>
      )}
    </section>
  )
}