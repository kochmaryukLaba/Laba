// Управляемая HTTP-ошибка: перехватывается в error handler и отдаётся клиенту
// в едином JSON-формате { error: { code, message, fields? } }
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message)
  }
}

type PostgrestLikeError = {
  code?: string
  message?: string
  details?: string | null
  hint?: string | null
}

// Переводит ожидаемые нарушения ограничений БД в безопасные 400/409,
// не раскрывая SQL и внутренние детали PostgreSQL. Недоступность сервиса остаётся 500.
export function mapSupabaseError(error: PostgrestLikeError): HttpError {
  switch (error.code) {
    case '23505':
      return new HttpError(409, 'CONFLICT', 'Запись с такими данными уже существует')
    case '23503':
      return new HttpError(
        400,
        'VALIDATION_ERROR',
        'Указан несуществующий связанный объект',
        { tagId: 'Выбранный тег не найден в справочнике' },
      )
    case '23514':
    case '23502':
    case '22P02':
      return new HttpError(
        400,
        'VALIDATION_ERROR',
        'Данные не соответствуют ограничениям базы данных',
      )
    case '42501':
      return new HttpError(403, 'FORBIDDEN', 'Недостаточно прав для выполнения операции')
    default:
      console.error('Supabase error:', { code: error.code, message: error.message })
      return new HttpError(500, 'INTERNAL_ERROR', 'Ошибка сервера при обращении к базе данных')
  }
}
