import { CREATE_TABLES_SQL } from '../schema';

/**
 * Миграция №1 — начальная схема.
 *
 * `PRAGMA foreign_keys = ON` здесь не нужен: pragma не действует внутри
 * транзакции, поэтому внешние ключи включаются в контексте сразу после
 * открытия базы (см. `contexts/DatabaseContext.tsx`).
 */
export const migration1 = {
  version: 1,
  name: '001_init',
  statements: CREATE_TABLES_SQL,
};
