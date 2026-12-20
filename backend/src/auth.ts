import type { NextFunction, Request, Response } from 'express'
import { HttpError } from './errors.js'

export type AuthContext = {
  token: string
  userId: string
}

export type AuthLocals = {
  auth: AuthContext
}

export type TokenVerifier = (token: string) => Promise<{ userId: string } | null>

// Извлекает Bearer token из Authorization, проверяет его через Supabase Auth (getUser)
// и сохраняет доверенный userId в res.locals.auth только на время текущего запроса
export function createRequireUser(verifyToken: TokenVerifier) {
  return async function requireUser(
    req: Request,
    res: Response<unknown, AuthLocals>,
    next: NextFunction,
  ): Promise<void> {
    const header = req.get('authorization')
    if (!header?.startsWith('Bearer ')) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Требуется вход'))
      return
    }

    const token = header.slice('Bearer '.length).trim()
    if (!token) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Требуется вход'))
      return
    }

    try {
      const verified = await verifyToken(token)
      if (!verified) {
        next(new HttpError(401, 'UNAUTHORIZED', 'Сессия недействительна'))
        return
      }
      res.locals.auth = { token, userId: verified.userId }
      next()
    } catch (error: unknown) {
      // Логируем техническую причину без токена; клиенту отдаём безопасный 401
      console.error('Auth verification error:', error instanceof Error ? error.message : 'unknown')
      next(new HttpError(401, 'UNAUTHORIZED', 'Сессия недействительна'))
    }
  }
}
