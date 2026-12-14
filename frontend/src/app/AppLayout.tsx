import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import type { AuthState } from '../hooks/useAuth'

type AppLayoutProps = {
  auth: AuthState
  onSignOut: () => Promise<void>
}

export function AppLayout({ auth, onSignOut }: AppLayoutProps) {
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')

  async function handleSignOutClick() {
    if (signingOut) return
    setSigningOut(true)
    setSignOutError('')
    try {
      await onSignOut()
    } catch (error: unknown) {
      setSignOutError(
        error instanceof Error ? error.message : 'Не удалось выйти из аккаунта.',
      )
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="app">
      <header>
        <p className="app-title">ДневничЁк</p>
        <div className="header-bar">
          <nav aria-label="Основная навигация">
            {auth.status === 'authenticated' ? (
              <>
                <NavLink to="/tasks" end>Задачи</NavLink>
                <NavLink to="/tasks/new">Создать</NavLink>
                <NavLink to="/summary">Сводка</NavLink>
              </>
            ) : (
              <NavLink to="/auth">Вход</NavLink>
            )}
          </nav>

          {auth.status === 'authenticated' && (
            <div className="auth-controls">
              <span>{auth.session.user.email}</span>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => { void handleSignOutClick() }}
              >
                {signingOut ? 'Выход…' : 'Выйти'}
              </button>
            </div>
          )}
        </div>
        {signOutError && <p role="alert">{signOutError}</p>}
      </header>
      <main><Outlet /></main>
    </div>
  )
}