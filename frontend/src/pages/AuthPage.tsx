import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import type { AuthState } from '../hooks/useAuth'

type AuthMode = 'login' | 'register'

type AuthPageProps = {
  auth: AuthState
}

export function AuthPage({ auth }: AuthPageProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  if (auth.status === 'checking') {
    return <p role="status">Проверяем сессию…</p>
  }

  if (auth.status === 'authenticated') {
    return <Navigate to="/tasks" replace />
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setError('')
    setMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Укажите email.')
      setMessage('')
      return
    }
    if (mode === 'register' && password.length < 6) {
      setError('Пароль должен содержать не менее 6 символов.')
      setMessage('')
      return
    }
    if (mode === 'login' && !password) {
      setError('Введите пароль.')
      setMessage('')
      return
    }

    setPending(true)
    setError('')
    setMessage('')

    try {
      if (mode === 'register') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (signUpError) throw signUpError
        if (data.session) {
          navigate('/tasks', { replace: true })
        } else {
          setMessage('Проверьте почту и подтвердите регистрацию.')
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (signInError) throw signInError
        navigate('/tasks', { replace: true })
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить запрос.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section>
      <h1>{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>

      <div className="auth-tabs" role="tablist" aria-label="Режим авторизации">
        <button
          type="button"
          onClick={() => switchMode('login')}
          disabled={pending || mode === 'login'}
        >
          Вход
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          disabled={pending || mode === 'register'}
        >
          Регистрация
        </button>
      </div>

      <form onSubmit={(event) => { void handleSubmit(event) }} noValidate>
        <label htmlFor="auth-email">Email</label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          value={email}
          disabled={pending}
          required
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="auth-password">Пароль</label>
        <input
          id="auth-password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password}
          disabled={pending}
          required
          onChange={(event) => setPassword(event.target.value)}
        />

        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}

        <button type="submit" disabled={pending}>
          {pending
            ? 'Отправка…'
            : mode === 'login'
              ? 'Войти'
              : 'Зарегистрироваться'}
        </button>
      </form>
    </section>
  )
}
