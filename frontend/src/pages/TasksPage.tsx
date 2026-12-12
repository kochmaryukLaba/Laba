import { Link } from 'react-router'
import { TaskCard } from '../components/TaskCard'
import { TaskFiltersForm } from '../components/TaskFiltersForm'
import {
  emptyTaskFilters,
  hasActiveTaskFilters,
  type TaskFilters,
} from '../services/tasks'
import type { Task } from '../types/task'

type TasksPageProps = {
  tasks: Task[]
  loading: boolean
  error: string
  filters: TaskFilters
  onApplyFilters: (filters: TaskFilters) => void
  onRetry: () => void
}

export function TasksPage({
  tasks,
  loading,
  error,
  filters,
  onApplyFilters,
  onRetry,
}: TasksPageProps) {
  const hasFilters = hasActiveTaskFilters(filters)
  const filtersKey = `${filters.query}|${filters.status}|${filters.tagId}`

  return (
    <section>
      <h1>Мои задачи</h1>
      <Link to="/tasks/new">Добавить задачу</Link>

      <TaskFiltersForm
        key={filtersKey}
        value={filters}
        pending={loading}
        onApply={onApplyFilters}
      />

      {loading && tasks.length === 0 ? (
        <p role="status">Загружаем задачи…</p>
      ) : error ? (
        <div>
          <p role="alert">{error}</p>
          <button type="button" onClick={onRetry}>
            Повторить
          </button>
        </div>
      ) : !loading && tasks.length === 0 ? (
        hasFilters ? (
          <div>
            <p>Совпадений не найдено.</p>
            <button
              type="button"
              onClick={() => onApplyFilters(emptyTaskFilters)}
            >
              Сбросить фильтры
            </button>
          </div>
        ) : (
          <div>
            <p>Задач пока нет.</p>
            <Link to="/tasks/new">Создать первую задачу</Link>
          </div>
        )
      ) : (
        <div className={loading ? 'task-list task-list--loading' : 'task-list'}>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </section>
  )
}