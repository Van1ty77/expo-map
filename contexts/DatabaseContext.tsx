import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import {
  deleteImageById,
  deleteMarkerById,
  getAllImages,
  getMarkerImages,
  getMarkers,
  insertImage,
  insertMarker,
  log,
  updateMarkerColor as updateMarkerColorById,
} from '@/database/operations';
import { LATEST_SCHEMA_VERSION, migrations } from '@/database/migrations';
import { DATABASE_NAME } from '@/database/schema';
import type { Marker, MarkerImage } from '@/types';

/**
 * Провайдер доступа к локальной базе данных.
 *
 * Слой доступа к данным (`database/operations.ts`) не зависит от React,
 * а этот контекст отвечает за:
 *  - открытие соединения и применение миграций;
 *  - кэширование данных в состоянии, чтобы экраны реагировали на изменения;
 *  - обработку ошибок и статуса загрузки.
 */
export interface DatabaseContextValue {
  /** Маркеры, прочитанные из базы (актуальное состояние). */
  markers: Marker[];
  /** Все изображения, прочитанные из базы. */
  images: MarkerImage[];
  /** Идёт ли инициализация или операция с базой. */
  isLoading: boolean;
  /** Последняя ошибка. */
  error: Error | null;
  /** Создаёт маркер и возвращает его id. */
  addMarker: (latitude: number, longitude: number, color?: string) => Promise<number>;
  /** Меняет цвет маркера. */
  updateMarkerColor: (id: number, color: string) => Promise<void>;
  /** Удаляет маркер вместе с изображениями. */
  deleteMarker: (id: number) => Promise<void>;
  /** Прикрепляет изображение к маркеру. */
  addImage: (markerId: number, uri: string) => Promise<void>;
  /** Удаляет изображение. */
  deleteImage: (id: number) => Promise<void>;
  /** Возвращает маркеры из базы. */
  getMarkers: () => Promise<Marker[]>;
  /** Возвращает изображения конкретного маркера. */
  getMarkerImages: (markerId: number) => Promise<MarkerImage[]>;
  /** Перечитывает данные из базы. */
  refresh: () => Promise<void>;
  /** Повторяет открытие базы — помогает, если в первый раз не получилось. */
  retryInit: () => Promise<void>;
  /** Сбрасывает сохранённую ошибку. */
  clearError: () => void;
}

const DatabaseContext = createContext<DatabaseContextValue | undefined>(undefined);

/** Читает маркеры и изображения из базы. */
async function loadAll(db: SQLiteDatabase): Promise<{ markers: Marker[]; images: MarkerImage[] }> {
  const [markers, images] = await Promise.all([getMarkers(db), getAllImages(db)]);
  return { markers, images };
}

/**
 * Применяет миграции, которых ещё нет в базе.
 *
 * Внешние ключи уже включены при открытии базы, поэтому `ON DELETE CASCADE`
 * работает.
 */
async function applyMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion > LATEST_SCHEMA_VERSION) {
    // База из более новой версии приложения — не понижаем схему молча.
    throw new Error(
      `Версия базы (${currentVersion}) новее, чем поддерживает приложение (${LATEST_SCHEMA_VERSION})`,
    );
  }

  const pending = migrations.filter((migration) => migration.version > currentVersion);
  for (const migration of pending) {
    // Версия схемы меняется в той же транзакции, что и сама миграция.
    // Иначе при падении между COMMIT и PRAGMA миграция повторилась бы
    // и упала с "duplicate column name".
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.statements);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
    log(`миграция применена: ${migration.name}`);
  }
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const dbRef = useRef<SQLiteDatabase | null>(null);
  const mountedRef = useRef(true);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [images, setImages] = useState<MarkerImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const requireDb = useCallback(() => {
    const db = dbRef.current;
    if (!db) {
      throw new Error('База данных ещё не инициализирована');
    }
    return db;
  }, []);

  const refresh = useCallback(async () => {
    const { markers: nextMarkers, images: nextImages } = await loadAll(requireDb());
    setMarkers(nextMarkers);
    setImages(nextImages);
  }, [requireDb]);

  /** Открывает базу, применяет миграции и читает данные. */
  const start = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const db = await openDatabaseAsync(DATABASE_NAME);
      // Внешние ключи включаем сразу и вне транзакции: pragma внутри
      // транзакции не действует, а без него не работает ON DELETE CASCADE.
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await applyMigrations(db);

      if (!mountedRef.current) {
        await db.closeAsync();
        return;
      }
      dbRef.current = db;

      const { markers: nextMarkers, images: nextImages } = await loadAll(db);
      setMarkers(nextMarkers);
      setImages(nextImages);
      log('база данных готова', { markers: nextMarkers.length, images: nextImages.length });
    } catch (e) {
      const normalized = e instanceof Error ? e : new Error(String(e));
      log('ошибка инициализации базы данных', normalized.message);
      setError(normalized);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    start();

    return () => {
      mountedRef.current = false;
      const db = dbRef.current;
      dbRef.current = null;
      db?.closeAsync().catch((e) => log('не удалось закрыть базу данных', e));
    };
  }, [start]);

  const run = useCallback(
    async <T,>(operation: () => Promise<T>): Promise<T> => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await operation();
        await refresh();
        return result;
      } catch (e) {
        const normalized = e instanceof Error ? e : new Error(String(e));
        setError(normalized);
        throw normalized;
      } finally {
        setIsLoading(false);
      }
    },
    [refresh],
  );

  const addMarker = useCallback(
    (latitude: number, longitude: number, color?: string) =>
      run(async () => insertMarker(requireDb(), latitude, longitude, color)),
    [requireDb, run],
  );

  const updateMarkerColor = useCallback(
    (id: number, color: string) => run(async () => updateMarkerColorById(requireDb(), id, color)),
    [requireDb, run],
  );

  const deleteMarker = useCallback(
    (id: number) => run(async () => deleteMarkerById(requireDb(), id)),
    [requireDb, run],
  );

  const addImage = useCallback(
    (markerId: number, uri: string) =>
      run(async () => {
        await insertImage(requireDb(), markerId, uri);
      }),
    [requireDb, run],
  );

  const deleteImage = useCallback(
    (id: number) => run(async () => deleteImageById(requireDb(), id)),
    [requireDb, run],
  );

  const getMarkersList = useCallback(async () => getMarkers(requireDb()), [requireDb]);
  const getMarkerImagesList = useCallback(
    async (markerId: number) => getMarkerImages(requireDb(), markerId),
    [requireDb],
  );
  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<DatabaseContextValue>(
    () => ({
      markers,
      images,
      isLoading,
      error,
      addMarker,
      updateMarkerColor,
      deleteMarker,
      addImage,
      deleteImage,
      getMarkers: getMarkersList,
      getMarkerImages: getMarkerImagesList,
      refresh,
      retryInit: start,
      clearError,
    }),
    [
      markers,
      images,
      isLoading,
      error,
      addMarker,
      updateMarkerColor,
      deleteMarker,
      addImage,
      deleteImage,
      getMarkersList,
      getMarkerImagesList,
      refresh,
      start,
      clearError,
    ],
  );

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
}

/** Хук доступа к локальной базе данных. */
export function useDatabase(): DatabaseContextValue {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used inside a DatabaseProvider');
  }
  return context;
}
