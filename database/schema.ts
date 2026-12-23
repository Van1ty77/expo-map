/** Описание схемы локальной базы данных.
 *
 * Схема хранится не в SQL-файлах, а в виде списка миграций
 * (`database/migrations`), которые применяются по порядку при старте приложения.
 */

import { Colors } from '@/constants/Colors';

/** Имя файла базы данных в директории документов приложения. */
export const DATABASE_NAME = 'markers.db';

/** Имена таблиц — чтобы не разбрасывать строки по коду. */
export const TABLES = {
  markers: 'markers',
  markerImages: 'marker_images',
} as const;

/** Цвет метки «Вы здесь» — его нельзя выбрать для обычной метки. */
export const USER_LOCATION_COLOR = Colors.accent;

/**
 * Палитра цветов метки — её можно выбрать на экране деталей.
 *
 * Цвета подобраны так, чтобы их оттенки отличались: на Android маркер
 * рисуется только оттенком (hue) выбранного цвета. Цвет «Вы здесь» в палитру
 * не входит, чтобы метки не путались с ним.
 */
export const MARKER_COLORS = [
  '#8e4ec6', // фиолетовый
  '#e5484d', // красный
  '#30a46c', // зелёный
  '#f5a524', // оранжевый
  '#e93d82', // розовый
  '#00b4d8', // голубой
] as const;

/** Цвет новой метки, если пользователь не выбрал другой. */
export const DEFAULT_MARKER_COLOR = MARKER_COLORS[0];

/**
 * Цвет, который раньше был общим и для меток, и для метки «Вы здесь».
 * Нужен, чтобы перекрасить уже сохранённые метки (миграция 003).
 */
export const LEGACY_DEFAULT_MARKER_COLOR = USER_LOCATION_COLOR;

/**
 * Схема таблиц.
 *
 * `marker_images.marker_id` ссылается на `markers.id` с `ON DELETE CASCADE`,
 * поэтому удаление маркера автоматически удаляет его изображения.
 * Внешние ключи включаются сразу после открытия базы
 * (см. `contexts/DatabaseContext.tsx`).
 */
export const CREATE_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS ${TABLES.markers} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ${TABLES.markerImages} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    marker_id INTEGER NOT NULL,
    uri TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (marker_id) REFERENCES ${TABLES.markers} (id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_marker_images_marker_id
    ON ${TABLES.markerImages} (marker_id);
`;
