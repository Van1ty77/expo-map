import type { SQLiteDatabase } from 'expo-sqlite';

import { TABLES } from './schema';
import type { Marker, MarkerImage } from '@/types';

type MarkerRow = {
  id: number;
  latitude: number;
  longitude: number;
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

const log = (message: string, payload?: unknown) => {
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

/** Возвращает все маркеры, отсортированные от новых к старым. */
export async function getMarkers(db: SQLiteDatabase): Promise<Marker[]> {
  const rows = await db.getAllAsync<MarkerRow>(
    `SELECT id, latitude, longitude, created_at FROM ${TABLES.markers} ORDER BY id DESC`,
  );
  return rows.map(mapMarker);
}

/** Возвращает один маркер по id или `null`. */
export async function getMarkerById(db: SQLiteDatabase, id: number): Promise<Marker | null> {
  const row = await db.getFirstAsync<MarkerRow>(
    `SELECT id, latitude, longitude, created_at FROM ${TABLES.markers} WHERE id = ?`,
    id,
  );
  return row ? mapMarker(row) : null;
}

/** Создаёт маркер и возвращает его id. */
export async function insertMarker(
  db: SQLiteDatabase,
  latitude: number,
  longitude: number,
): Promise<number> {
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO ${TABLES.markers} (latitude, longitude, created_at) VALUES (?, ?, ?)`,
    latitude,
    longitude,
    createdAt,
  );
  log('insertMarker', { id: result.lastInsertRowId, latitude, longitude });
  return result.lastInsertRowId;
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
