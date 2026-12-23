/**
 * Описание схемы локальной базы данных.
 *
 * Схема хранится не в SQL-файлах, а в виде списка миграций
 * (`database/migrations`), которые применяются по порядку при старте приложения.
 */

/** Имя файла базы данных в директории документов приложения. */
export const DATABASE_NAME = 'markers.db';

/** Имена таблиц — чтобы не разбрасывать строки по коду. */
export const TABLES = {
  markers: 'markers',
  markerImages: 'marker_images',
} as const;

/**
 * Схема таблиц.
 *
 * `marker_images.marker_id` ссылается на `markers.id` с `ON DELETE CASCADE`,
 * поэтому удаление маркера автоматически удаляет его изображения
 * (внешние ключи включаются миграцией `001_init`).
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
