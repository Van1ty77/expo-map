/**
 * Вспомогательные функции приложения.
 */

/**
 * Текст ошибки для показа пользователю.
 *
 * Позволяет не повторять одну и ту же проверку `e instanceof Error` в каждом
 * обработчике.
 */
export function getErrorMessage(error: unknown, fallback = 'Произошла неизвестная ошибка.'): string {
  return error instanceof Error ? error.message : fallback;
}
