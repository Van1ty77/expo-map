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
  addMarker: (latitude: number, longitude: number) => Promise<number>;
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
  /** Сбрасывает сохранённую ошибку. */
  clearError: () => void;
}

const DatabaseContext = createContext<DatabaseContextValue | undefined>(undefined);

const log = (message: string, payload?: unknown) => {
  if (__DEV__) {
    console.log(`[db] ${message}`, payload ?? '');
  }
};

/** Применяет миграции, которых ещё нет в базе. */
async function applyMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  const pending = migrations.filter((migration) => migration.version > currentVersion);
  for (const migration of pending) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.statements);
    });
    await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    log(`миграция применена: ${migration.name}`);
  }

  if (currentVersion > LATEST_SCHEMA_VERSION) {
    // База из более новой версии приложения — не понижаем схему молча.
    throw new Error(
      `Версия базы (${currentVersion}) новее, чем поддерживает приложение (${LATEST_SCHEMA_VERSION})`,
    );
  }
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const dbRef = useRef<SQLiteDatabase | null>(null);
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
    const db = requireDb();
    const [nextMarkers, nextImages] = await Promise.all([getMarkers(db), getAllImages(db)]);
    setMarkers(nextMarkers);
    setImages(nextImages);
  }, [requireDb]);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const db = await openDatabaseAsync(DATABASE_NAME);
        await applyMigrations(db);
        if (cancelled) {
          await db.closeAsync();
          return;
        }
        dbRef.current = db;

        const [nextMarkers, nextImages] = await Promise.all([getMarkers(db), getAllImages(db)]);
        if (cancelled) {
          return;
        }
        setMarkers(nextMarkers);
        setImages(nextImages);
        log('база данных готова', { markers: nextMarkers.length, images: nextImages.length });
      } catch (e) {
        const normalized = e instanceof Error ? e : new Error(String(e));
        log('ошибка инициализации базы данных', normalized.message);
        if (!cancelled) {
          setError(normalized);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      const db = dbRef.current;
      dbRef.current = null;
      if (db) {
        db.closeAsync().catch((e) => log('не удалось закрыть базу данных', e));
      }
    };
  }, []);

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
    (latitude: number, longitude: number) =>
      run(async () => insertMarker(requireDb(), latitude, longitude)),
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
      deleteMarker,
      addImage,
      deleteImage,
      getMarkers: getMarkersList,
      getMarkerImages: getMarkerImagesList,
      refresh,
      clearError,
    }),
    [
      markers,
      images,
      isLoading,
      error,
      addMarker,
      deleteMarker,
      addImage,
      deleteImage,
      getMarkersList,
      getMarkerImagesList,
      refresh,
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
