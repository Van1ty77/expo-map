import { DEFAULT_MARKER_COLOR, TABLES } from '../schema';

/**
 * Миграция №2 — цвет метки.
 *
 * Добавляет колонку `color` в таблицу меток. Значение по умолчанию —
 * синий цвет, как у новых меток.
 */
export const migration2 = {
  version: 2,
  name: '002_add_marker_color',
  statements: `ALTER TABLE ${TABLES.markers}
    ADD COLUMN color TEXT NOT NULL DEFAULT '${DEFAULT_MARKER_COLOR}';`,
};
