import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Task } from '../types/task'
import { useTags } from '../hooks/useTags'

type TaskDetailsPageProps = {
  tasks: Task[]
  loading: boolean
  onDelete: (id: string) => Promise<void>
}

export function TaskDetailsPage({ tasks, loading, onDelete }: TaskDetailsPageProps) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { load } = useTags()
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const task = tasks.find((item) => item.id === id)

  if (loading) {
    return <p role="status">Загружаем задачу…</p>
  }

  if (!task) {
    return (
      <section>
        <h1>Задача не найдена</h1>
        <Link to="/tasks">К списку задач</Link>
      </section>
    )
  }

  async function handleDelete(taskId: string, taskTitle: string) {
    if (deleting) return
    if (!window.confirm(`Удалить задачу «${taskTitle}»?`)) return
    try {
      setDeleting(true)
      setDeleteError('')
      await onDelete(taskId)
      navigate('/tasks', { replace: true })
    } catch (error: unknown) {
      setDeleteError(
        error instanceof Error ? error.message : 'Не удалось удалить задачу.',
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section>
      <h1>{task.title}</h1>
      <p>{task.description}</p>
      <p>Срок: {task.dueDate}</p>
      <p>Статус: {task.status}</p>
      <p>Приоритет: {task.priority}</p>
      <p>
        Тег:{' '}
        {(load.status === 'success'
          ? load.data.find((tag) => tag.id === task.tag)?.name
          : undefined) ?? task.tag}
      </p>
      {deleteError && <p role="alert">{deleteError}</p>}
      <Link to="/tasks">К списку задач</Link>
      <Link to={`/tasks/${task.id}/edit`}>Редактировать</Link>
      <button
        type="button"
        disabled={deleting}
        onClick={() => { void handleDelete(task.id, task.title) }}
      >
        {deleting ? 'Удаляем…' : 'Удалить'}
      </button>
    </section>
  )
}
