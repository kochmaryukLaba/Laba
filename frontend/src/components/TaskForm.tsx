import { useState } from 'react'
import type { FormEvent } from 'react'
import type { TaskDraft } from '../types/task'
import { useTags } from '../hooks/useTags'

type TaskFormProps = {
  initialValues: TaskDraft
  onSave: (draft: TaskDraft) => Promise<void>
  onCancel: () => void
}

export function TaskForm(props: TaskFormProps) {
  const [draft, setDraft] = useState(() => ({ ...props.initialValues }))
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const { load, retry } = useTags()
  const tags = load.status === 'success' ? load.data : []
  const selectedTagExists = tags.some((tag) => tag.id === draft.tag)
  const canSave = load.status === 'success' && selectedTagExists

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!canSave) {
      setError('Дождитесь справочника и выберите доступный тег.')
      return
    }
    const title = draft.title.trim()
    if (title.length < 3 || title.length > 100) {
      setError('Название должно содержать от 3 до 100 символов.')
      return
    }
    if (!draft.dueDate) {
      setError('Укажите срок задачи.')
      return
    }
    if (draft.status === 'Завершено' && draft.description.trim() === '') {
      setError('Для завершённой задачи заполните описание результата.')
      return
    }
    setError('')
    try {
      setPending(true)
      setSubmitError('')
      await props.onSave({ ...draft, title })
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Не удалось сохранить запись.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={(event) => { void handleSubmit(event) }} noValidate>
      <label htmlFor="task-title">Название</label>
      <input
        id="task-title"
        value={draft.title}
        disabled={pending}
        required
        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
      />

      <label htmlFor="task-description">Описание</label>
      <textarea
        id="task-description"
        value={draft.description}
        disabled={pending}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
      />

      <label htmlFor="task-date">Срок</label>
      <input
        id="task-date"
        type="date"
        value={draft.dueDate}
        disabled={pending}
        required
        onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
      />

      <label htmlFor="task-status">Статус</label>
      <select
        id="task-status"
        value={draft.status}
        disabled={pending}
        onChange={(e) => {
          const status = e.target.value
          if (status === 'В планах' || status === 'В процессе' || status === 'Завершено') {
            setDraft({ ...draft, status })
          }
        }}
      >
        <option value="В планах">В планах</option>
        <option value="В процессе">В процессе</option>
        <option value="Завершено">Завершено</option>
      </select>

      <label htmlFor="task-priority">Приоритет</label>
      <select
        id="task-priority"
        value={draft.priority}
        disabled={pending}
        onChange={(e) => {
          const priority = e.target.value
          if (priority === 'не горит' || priority === 'средний' || priority === 'горит') {
            setDraft({ ...draft, priority })
          }
        }}
      >
        <option value="не горит">не горит</option>
        <option value="средний">средний</option>
        <option value="горит">горит</option>
      </select>

      <label htmlFor="task-tag">Тег</label>
      <select
        id="task-tag"
        value={draft.tag}
        required
        disabled={pending || load.status !== 'success' || tags.length === 0}
        onChange={(event) => setDraft({ ...draft, tag: event.target.value })}
      >
        <option value="">Выберите тег</option>
        {draft.tag !== '' && !selectedTagExists && (
          <option value={draft.tag} disabled>
            Текущий код: {draft.tag} — выберите доступный тег
          </option>
        )}
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>{tag.name}</option>
        ))}
      </select>

      {load.status === 'loading' && (
        <p role="status">Загружаем теги…</p>
      )}
      {load.status === 'error' && (
        <div>
          <p role="alert">{load.message}</p>
          <button type="button" onClick={retry} disabled={pending}>Повторить</button>
        </div>
      )}
      {load.status === 'success' && tags.length === 0 && (
        <div>
          <p role="status">Тегов пока нет. Сохранение недоступно.</p>
          <button type="button" onClick={retry} disabled={pending}>Повторить</button>
        </div>
      )}
      {(load.status === 'loading' ||
        (load.status === 'success' && tags.length > 0)) && (
        <button
          type="button"
          onClick={retry}
          disabled={pending || load.status === 'loading'}
        >
          Обновить справочник
        </button>
      )}
      {load.status === 'success' && tags.length > 0 &&
        draft.tag !== '' && !selectedTagExists && (
        <p role="status">
          Тег «{draft.tag}» отсутствует в справочнике. Выберите доступный вариант.
        </p>
      )}

      {error && <p role="alert">{error}</p>}
      {submitError && <p role="alert">{submitError}</p>}
      <button type="submit" disabled={!canSave || pending}>
        {pending ? 'Сохраняем…' : 'Сохранить'}
      </button>
      <button type="button" onClick={props.onCancel} disabled={pending}>
        Отмена
      </button>
    </form>
  )
}
