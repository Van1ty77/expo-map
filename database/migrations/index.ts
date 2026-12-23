import { migration1 } from './001_init';
import { migration2 } from './002_add_marker_color';

/** Одна миграция: номер версии, имя и SQL-скрипт. */
export interface Migration {
  version: number;
  name: string;
  statements: string;
}

/**
 * Список миграций. Важно: массив должен оставаться упорядоченным по `version`,
 * миграции только добавляются — уже применённые не изменяются.
 */
export const migrations: Migration[] = [migration1, migration2];

/** Текущая версия схемы базы данных. */
export const LATEST_SCHEMA_VERSION = migrations.reduce(
  (max, migration) => Math.max(max, migration.version),
  0,
);
