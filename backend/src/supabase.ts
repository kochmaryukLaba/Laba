import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type BackendConfig = {
  supabaseUrl: string
  supabasePublishableKey: string
  frontendOrigin: string
  host: string
  port: number
}

// В Node 24+ process.loadEnvFile загружает локальный backend/.env без внешних библиотек
export function loadLocalEnvIfExists(): void {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  const envPath = path.resolve(currentDir, '..', '.env')
  if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath)
  }
}

export function loadBackendConfig(env: NodeJS.ProcessEnv = process.env): BackendConfig {
  const supabaseUrl = env.SUPABASE_URL?.trim() ?? ''
  const supabasePublishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  const frontendOrigin = (env.FRONTEND_ORIGIN?.trim() || 'http://localhost:5173').replace(/\/$/, '')
  const host = env.HOST?.trim() || '0.0.0.0'
  const port = Number(env.PORT ?? 3000)

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Не настроены обязательные переменные окружения: SUPABASE_URL и SUPABASE_PUBLISHABLE_KEY (см. backend/.env.example)',
    )
  }

  // Явная защита от случайного использования secret key в учебном backend
  if (supabasePublishableKey.startsWith('sb_secret_')) {
    throw new Error(
      'В SUPABASE_PUBLISHABLE_KEY указан secret key. Используйте только publishable key.',
    )
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a positive integer')
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
    frontendOrigin,
    host,
    port,
  }
}

const STATELESS_AUTH_OPTIONS = {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false,
} as const

// Серверный клиент для проверки JWT через auth.getUser(token) без хранения сессии
export function createAuthClient(config: Pick<BackendConfig, 'supabaseUrl' | 'supabasePublishableKey'>): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: STATELESS_AUTH_OPTIONS,
  })
}

// Request-scoped клиент: создаётся отдельно для каждого HTTP-запроса с JWT текущего пользователя,
// чтобы RLS в PostgreSQL видел роль authenticated и auth.uid() без смешивания контекстов
export function createUserClient(
  config: Pick<BackendConfig, 'supabaseUrl' | 'supabasePublishableKey'>,
  token: string,
): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    accessToken: async () => token,
    auth: STATELESS_AUTH_OPTIONS,
  })
}
