import { CREATE_TABLES_SQL } from '../schema';

/**
 * Миграция №1 — начальная схема.
 *
 * Первой командой включается `foreign_keys`, чтобы работал
 * `ON DELETE CASCADE` для изображений маркера.
 */
export const migration001 = {
  version: 1,
  name: '001_init',
  statements: `
    PRAGMA foreign_keys = ON;
    ${CREATE_TABLES_SQL}
  `,
};
