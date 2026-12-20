import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './app/AppLayout'
import { TasksPage } from './pages/TasksPage'
import { TaskDetailsPage } from './pages/TaskDetailsPage'
import { NewTaskPage } from './pages/NewTaskPage'
import { EditTaskPage } from './pages/EditTaskPage'
import { SummaryPage } from './pages/SummaryPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AuthPage } from './pages/AuthPage'
import { RequireAuth } from './components/RequireAuth'
import { useAuth } from './hooks/useAuth'
import { ApiError } from './lib/api'
import { supabase } from './lib/supabase'
import {
  createTask as createTaskInDb,
  deleteTask as deleteTaskInDb,
  emptyTaskFilters,
  getTasks,
  updateTask as updateTaskInDb,
  type TaskFilters,
} from './services/tasks'
import type { Task, TaskDraft } from './types/task'
import './App.css'

type TasksResult = {
  userId: string
  attempt: number
  filters: TaskFilters
  items: Task[]
  error: string
}

export default function App() {
  const auth = useAuth()
  const userId = auth.status === 'authenticated' ? auth.session.user.id : null
  const accessToken =
    auth.status === 'authenticated' ? auth.session.access_token : null

  const [appliedFilters, setAppliedFilters] = useState<TaskFilters>(emptyTaskFilters)
  const [tasksResult, setTasksResult] = useState<TasksResult | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return

    let active = true
    getTasks(appliedFilters)
      .then((items) => {
        if (!active) return
        setTasksResult({
          userId,
          attempt: loadAttempt,
          filters: appliedFilters,
          items,
          error: '',
        })
      })
      .catch((error: unknown) => {
        if (!active) return
        setTasksResult({
          userId,
          attempt: loadAttempt,
          filters: appliedFilters,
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
  }, [userId, loadAttempt, appliedFilters])

  const hasUserResult = userId !== null && tasksResult !== null && tasksResult.userId === userId
  const hasCurrentResult =
    hasUserResult &&
    tasksResult.attempt === loadAttempt &&
    tasksResult.filters === appliedFilters

  const currentTasks = hasUserResult ? tasksResult.items : []
  const isTasksLoading = userId !== null && !hasCurrentResult
  const currentTasksError = hasCurrentResult ? tasksResult.error : ''

  function retryTasks() {
    setLoadAttempt((current) => current + 1)
  }

  async function reloadTasks(filters: TaskFilters = appliedFilters) {
    if (!userId) return
    const items = await getTasks(filters)
    setTasksResult({
      userId,
      attempt: loadAttempt,
      filters,
      items,
      error: '',
    })
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
    setTasksResult(null)
    setAppliedFilters(emptyTaskFilters)
  }

  async function handleCreateTask(draft: TaskDraft): Promise<string> {
    if (!accessToken) {
      throw new ApiError(401, {
        code: 'UNAUTHORIZED',
        message: 'Сессия истекла. Войдите снова.',
      })
    }
    const created = await createTaskInDb(draft, accessToken)
    setAppliedFilters(emptyTaskFilters)
    await reloadTasks(emptyTaskFilters)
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
                filters={appliedFilters}
                onApplyFilters={setAppliedFilters}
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
          <Route
            path="summary"
            element={
              <SummaryPage
                accessToken={accessToken}
                tasks={currentTasks}
                loading={isTasksLoading}
                error={currentTasksError}
                onRetry={retryTasks}
              />
            }
          />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}