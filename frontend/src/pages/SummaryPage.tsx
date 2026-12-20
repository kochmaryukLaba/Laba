import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../lib/api'
import { supabase } from '../lib/supabase'
import { getTaskSummary, type TaskSummary } from '../services/summary'
import type { Task } from '../types/task'

type SummaryPageProps = {
  accessToken: string | null
  tasks: Task[]
  loading: boolean
  error: string
  onRetry: () => void
}

type SummaryState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'success'; data: TaskSummary; signature: string }
  | {
      status: 'error'
      message: string
      fields?: Record<string, string>
      sessionExpired?: boolean
      signature: string
    }

export function SummaryPage({
  accessToken,
  tasks,
  loading,
  error,
  onRetry,
}: SummaryPageProps) {
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [state, setState] = useState<SummaryState>({ status: 'idle' })

  // Сигнатура списка задач и выбранного периода: если задачи или период изменились,
  // прошлый результат помечается устаревшим (isStale)
  const currentSignature = `${from}..${to}::${tasks
    .map((task) => `${task.id}:${task.status}:${task.dueDate}`)
    .join('|')}`

  const isStale =
    (state.status === 'success' || state.status === 'error') &&
    state.signature !== currentSignature

  async function handleReLogin() {
    await supabase.auth.signOut({ scope: 'local' })
    navigate('/auth')
  }

  async function handleCalculate() {
    if (state.status === 'pending') return
    if (!accessToken) {
      setState({
        status: 'error',
        message: 'Сессия истекла. Войдите снова, чтобы получить сводку.',
        sessionExpired: true,
        signature: currentSignature,
      })
      return
    }

    setState({ status: 'pending' })
    try {
      const data = await getTaskSummary(accessToken, {
        from: from || undefined,
        to: to || undefined,
      })
      setState({ status: 'success', data, signature: currentSignature })
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setState({
          status: 'error',
          message:
            err.status === 401
              ? 'Сессия истекла или недействительна. Войдите снова.'
              : err.message,
          fields: err.status === 400 ? err.fields : undefined,
          sessionExpired: err.status === 401,
          signature: currentSignature,
        })
      } else {
        setState({
          status: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Не удалось рассчитать сводку.',
          signature: currentSignature,
        })
      }
    }
  }

  return (
    <section>
      <h1>Сводка по задачам</h1>
      <p>
        Расчёт выполняется на сервере Node API напрямую по вашим записям в
        Supabase (с учётом RLS).
      </p>

      {error && (
        <div>
          <p role="alert">{error}</p>
          <button type="button" onClick={onRetry}>
            Повторить загрузку списка
          </button>
        </div>
      )}

      <div className="summary-actions">
        <div className="summary-field">
          <label htmlFor="summary-from">Срок с</label>
          <input
            id="summary-from"
            type="date"
            value={from}
            disabled={state.status === 'pending'}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div className="summary-field">
          <label htmlFor="summary-to">по</label>
          <input
            id="summary-to"
            type="date"
            value={to}
            disabled={state.status === 'pending'}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <div className="summary-buttons">
          {(from || to) && (
            <button
              type="button"
              disabled={state.status === 'pending'}
              onClick={() => {
                setFrom('')
                setTo('')
              }}
            >
              Сбросить период
            </button>
          )}
          <button
            type="button"
            className="summary-submit"
            disabled={state.status === 'pending' || loading}
            onClick={() => { void handleCalculate() }}
          >
            {state.status === 'pending' ? 'Считаем…' : 'Рассчитать'}
          </button>
        </div>
      </div>

      {state.status === 'idle' && (
        <p role="status">
          Нажмите «Рассчитать», чтобы загрузить личную сводку из Node API по
          базе данных.
        </p>
      )}

      {state.status === 'pending' && (
        <p role="status">Выполняем расчёт на сервере по БД…</p>
      )}

      {isStale && (
        <p role="status">
          Список задач или период изменился — показан прошлый результат. Нажмите
          «Рассчитать» для обновления.
        </p>
      )}

      {state.status === 'error' && (
        <div role="alert">
          <p>{state.message}</p>
          {state.fields?.from && <p>{state.fields.from}</p>}
          {state.fields?.to && <p>{state.fields.to}</p>}
          {state.sessionExpired && (
            <button type="button" onClick={() => { void handleReLogin() }}>
              Войти снова
            </button>
          )}
        </div>
      )}

      {state.status === 'success' && (
        <div
          className={
            isStale ? 'summary-grid summary-grid--stale' : 'summary-grid'
          }
        >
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
    </section>
  )
}
