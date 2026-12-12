import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTags } from '../hooks/useTags'
import { emptyTaskFilters, type TaskFilters } from '../services/tasks'

type TaskFiltersFormProps = {
  value: TaskFilters
  pending: boolean
  onApply: (filters: TaskFilters) => void
}

export function TaskFiltersForm({ value, pending, onApply }: TaskFiltersFormProps) {
  const [draft, setDraft] = useState<TaskFilters>(value)
  const { load } = useTags()
  const tags = load.status === 'success' ? load.data : []

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    onApply({ ...draft, query: draft.query.trim() })
  }

  function handleReset() {
    if (pending) return
    setDraft(emptyTaskFilters)
    onApply(emptyTaskFilters)
  }

  return (
    <form className="filters-form" onSubmit={handleSubmit}>
      <div className="filters-field">
        <label htmlFor="filter-query">Поиск по названию</label>
        <input
          id="filter-query"
          type="search"
          maxLength={100}
          placeholder="Введите текст…"
          value={draft.query}
          disabled={pending}
          onChange={(e) => setDraft({ ...draft, query: e.target.value })}
        />
      </div>

      <div className="filters-field">
        <label htmlFor="filter-status">Статус</label>
        <select
          id="filter-status"
          value={draft.status}
          disabled={pending}
          onChange={(e) => {
            const status = e.target.value
            if (
              status === 'all' ||
              status === 'В планах' ||
              status === 'В процессе' ||
              status === 'Завершено'
            ) {
              setDraft({ ...draft, status })
            }
          }}
        >
          <option value="all">Все</option>
          <option value="В планах">В планах</option>
          <option value="В процессе">В процессе</option>
          <option value="Завершено">Завершено</option>
        </select>
      </div>

      <div className="filters-field">
        <label htmlFor="filter-tag">Тег</label>
        <select
          id="filter-tag"
          value={draft.tagId}
          disabled={pending || load.status === 'loading'}
          onChange={(e) => setDraft({ ...draft, tagId: e.target.value })}
        >
          <option value="all">Все теги</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      </div>

      <div className="filters-actions">
        <button type="submit" disabled={pending}>
          {pending ? 'Применяем…' : 'Применить'}
        </button>
        <button type="button" disabled={pending} onClick={handleReset}>
          Сбросить
        </button>
      </div>
    </form>
  )
}