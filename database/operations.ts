import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_MARKER_COLOR, TABLES } from './schema';
import type { Marker, MarkerImage } from '@/types';

type MarkerRow = {
  id: number;
  latitude: number;
  longitude: number;
  color: string;
  created_at: string;
};

type MarkerImageRow = {
  id: number;
  marker_id: number;
  uri: string;
  created_at: string;
};

/**
 * Слой доступа к данным.
 *
 * Все функции принимают готовый `SQLiteDatabase` и не знают ничего о React —
 * это позволяет использовать их и из контекста, и из тестов.
 * SQL собирается только из констант, пользовательские данные передаются
 * параметрами, поэтому инъекции невозможны.
 */

/** Логирование операций с базой — только в режиме разработки. */
export const log = (message: string, payload?: unknown) => {
  if (__DEV__) {
    console.log(`[db] ${message}`, payload ?? '');
  }
};

/** Преобразует строку из БД в ISO-дату. */
function toIsoDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function mapMarker(row: MarkerRow): Marker {
  return {
    id: row.id,
    latitude: row.latitude,
    longitude: row.longitude,
    color: row.color || DEFAULT_MARKER_COLOR,
    createdAt: toIsoDate(row.created_at),
  };
}

function mapMarkerImage(row: MarkerImageRow): MarkerImage {
  return {
    id: row.id,
    markerId: row.marker_id,
    uri: row.uri,
    createdAt: toIsoDate(row.created_at),
  };
}

/**
 * Номер новой метки — минимальный свободный.
 *
 * Номера переиспользуются: после удаления метки её номер снова свободен.
 * Варианты: единица (если ещё не занята), следующий за каждым занятым номером
 * и «один больше максимального». Из свободных выбирается наименьший.
 */
const NEXT_MARKER_ID_SQL = `
  SELECT 1 AS candidate
    WHERE NOT EXISTS (SELECT 1 FROM ${TABLES.markers} WHERE id = 1)
  UNION ALL
  SELECT m.id + 1 FROM ${TABLES.markers} m
    WHERE NOT EXISTS (SELECT 1 FROM ${TABLES.markers} m2 WHERE m2.id = m.id + 1)
  UNION ALL
  SELECT MAX(id) + 1 FROM ${TABLES.markers}
`;

/** Возвращает все маркеры, от новых к старым. */
export async function getMarkers(db: SQLiteDatabase): Promise<Marker[]> {
  const rows = await db.getAllAsync<MarkerRow>(
    `SELECT id, latitude, longitude, color, created_at FROM ${TABLES.markers}
     ORDER BY created_at DESC, id DESC`,
  );
  return rows.map(mapMarker);
}

/**
 * Создаёт маркер с минимальным свободным номером и возвращает его id.
 *
 * Номер выбирается и метка вставляется одним запросом — так два одновременных
 * создания не получат один и тот же номер.
 */
export async function insertMarker(
  db: SQLiteDatabase,
  latitude: number,
  longitude: number,
  color: string = DEFAULT_MARKER_COLOR,
): Promise<number> {
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO ${TABLES.markers} (id, latitude, longitude, color, created_at)
     SELECT MIN(candidate), ?, ?, ?, ? FROM (${NEXT_MARKER_ID_SQL})`,
    latitude,
    longitude,
    color,
    createdAt,
  );
  log('insertMarker', { id: result.lastInsertRowId, latitude, longitude, color });
  return result.lastInsertRowId;
}

/** Меняет цвет метки. */
export async function updateMarkerColor(
  db: SQLiteDatabase,
  id: number,
  color: string,
): Promise<void> {
  const result = await db.runAsync(
    `UPDATE ${TABLES.markers} SET color = ? WHERE id = ?`,
    color,
    id,
  );
  if (result.changes === 0) {
    throw new Error(`Маркер с id=${id} не найден`);
  }
  log('updateMarkerColor', { id, color });
}

/**
 * Удаляет маркер вместе со всеми его изображениями.
 *
 * Операция выполняется в транзакции: если удаление изображений не удастся,
 * маркер останется в базе, и база не окажется в промежуточном состоянии.
 */
export async function deleteMarkerById(db: SQLiteDatabase, id: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM ${TABLES.markerImages} WHERE marker_id = ?`, id);
    const result = await db.runAsync(`DELETE FROM ${TABLES.markers} WHERE id = ?`, id);
    if (result.changes === 0) {
      throw new Error(`Маркер с id=${id} не найден`);
    }
  });
  log('deleteMarker', { id });
}

/** Возвращает изображения конкретного маркера. */
export async function getMarkerImages(db: SQLiteDatabase, markerId: number): Promise<MarkerImage[]> {
  const rows = await db.getAllAsync<MarkerImageRow>(
    `SELECT id, marker_id, uri, created_at FROM ${TABLES.markerImages} WHERE marker_id = ? ORDER BY id DESC`,
    markerId,
  );
  return rows.map(mapMarkerImage);
}

/** Прикрепляет изображение к маркеру. */
export async function insertImage(
  db: SQLiteDatabase,
  markerId: number,
  uri: string,
): Promise<number> {
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO ${TABLES.markerImages} (marker_id, uri, created_at) VALUES (?, ?, ?)`,
    markerId,
    uri,
    createdAt,
  );
  log('insertImage', { id: result.lastInsertRowId, markerId });
  return result.lastInsertRowId;
}

/** Удаляет изображение по id. */
export async function deleteImageById(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM ${TABLES.markerImages} WHERE id = ?`, id);
  log('deleteImage', { id });
}

/** Возвращает все изображения (используется для синхронизации состояния). */
export async function getAllImages(db: SQLiteDatabase): Promise<MarkerImage[]> {
  const rows = await db.getAllAsync<MarkerImageRow>(
    `SELECT id, marker_id, uri, created_at FROM ${TABLES.markerImages} ORDER BY id DESC`,
  );
  return rows.map(mapMarkerImage);
}
