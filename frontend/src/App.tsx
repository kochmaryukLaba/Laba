import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './app/AppLayout'
import { TasksPage } from './pages/TasksPage'
import { TaskDetailsPage } from './pages/TaskDetailsPage'
import { NewTaskPage } from './pages/NewTaskPage'
import { EditTaskPage } from './pages/EditTaskPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AuthPage } from './pages/AuthPage'
import { RequireAuth } from './components/RequireAuth'
import { useAuth } from './hooks/useAuth'
import { supabase } from './lib/supabase'
import {
  createTask as createTaskInDb,
  deleteTask as deleteTaskInDb,
  getTasks,
  updateTask as updateTaskInDb,
} from './services/tasks'
import type { Task, TaskDraft } from './types/task'
import './App.css'

type TasksResult = {
  userId: string
  attempt: number
  items: Task[]
  error: string
}

export default function App() {
  const auth = useAuth()
  const userId = auth.status === 'authenticated' ? auth.session.user.id : null

  const [tasksResult, setTasksResult] = useState<TasksResult | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return

    let active = true
    getTasks()
      .then((items) => {
        if (!active) return
        setTasksResult({ userId, attempt: loadAttempt, items, error: '' })
      })
      .catch((error: unknown) => {
        if (!active) return
        setTasksResult({
          userId,
          attempt: loadAttempt,
          items: [],
          error:
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить задачи.',
        })
      })

    return () => {
      active = false
    }
  }, [userId, loadAttempt])

  const hasCurrentResult =
    userId !== null &&
    tasksResult !== null &&
    tasksResult.userId === userId &&
    tasksResult.attempt === loadAttempt

  const currentTasks = hasCurrentResult ? tasksResult.items : []
  const isTasksLoading = userId !== null && !hasCurrentResult
  const currentTasksError = hasCurrentResult ? tasksResult.error : ''

  function retryTasks() {
    setLoadAttempt((current) => current + 1)
  }

  async function reloadTasks() {
    if (!userId) return
    const items = await getTasks()
    setTasksResult({ userId, attempt: loadAttempt, items, error: '' })
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
    setTasksResult(null)
  }

  async function handleCreateTask(draft: TaskDraft): Promise<string> {
    const created = await createTaskInDb(draft)
    await reloadTasks()
    return created.id
  }

  async function handleUpdateTask(id: string, draft: TaskDraft): Promise<void> {
    await updateTaskInDb(id, draft)
    await reloadTasks()
  }

  async function handleDeleteTask(id: string): Promise<void> {
    await deleteTaskInDb(id)
    await reloadTasks()
  }

  return (
    <Routes>
      <Route element={<AppLayout auth={auth} onSignOut={handleSignOut} />}>
        <Route path="auth" element={<AuthPage auth={auth} />} />
        <Route element={<RequireAuth auth={auth} />}>
          <Route index element={<Navigate to="/tasks" replace />} />
          <Route
            path="tasks"
            element={
              <TasksPage
                tasks={currentTasks}
                loading={isTasksLoading}
                error={currentTasksError}
                onRetry={retryTasks}
              />
            }
          />
          <Route
            path="tasks/new"
            element={<NewTaskPage onCreate={handleCreateTask} />}
          />
          <Route
            path="tasks/:id"
            element={
              <TaskDetailsPage
                tasks={currentTasks}
                loading={isTasksLoading}
                onDelete={handleDeleteTask}
              />
            }
          />
          <Route
            path="tasks/:id/edit"
            element={
              <EditTaskPage
                tasks={currentTasks}
                loading={isTasksLoading}
                onUpdate={handleUpdateTask}
              />
            }
          />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
