import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Marker, MarkerImage } from '@/types';

/**
 * Хранилище маркеров в памяти.
 *
 * Это первая итерация приложения (Задание 1): данные живут только до
 * перезапуска приложения. В Задании 2 контекст заменяется на
 * `DatabaseContext`, работающий поверх SQLite.
 */
export interface MarkersContextValue {
  /** Актуальный список маркеров. */
  markers: Marker[];
  /** Все изображения, сгруппированные по `markerId`. */
  images: MarkerImage[];
  /** Идёт ли сейчас операция с данными. */
  isLoading: boolean;
  /** Последняя ошибка (если операция завершилась неудачей). */
  error: Error | null;
  /** Создаёт маркер и возвращает его id. */
  addMarker: (latitude: number, longitude: number) => Promise<number>;
  /** Удаляет маркер вместе со всеми его изображениями. */
  deleteMarker: (id: number) => Promise<void>;
  /** Прикрепляет изображение к маркеру. */
  addImage: (markerId: number, uri: string) => Promise<void>;
  /** Удаляет изображение. */
  deleteImage: (id: number) => Promise<void>;
  /** Возвращает список всех маркеров. */
  getMarkers: () => Promise<Marker[]>;
  /** Возвращает изображения конкретного маркера. */
  getMarkerImages: (markerId: number) => Promise<MarkerImage[]>;
  /** Сбрасывает сохранённую ошибку. */
  clearError: () => void;
}

const MarkersContext = createContext<MarkersContextValue | undefined>(undefined);

export function MarkersProvider({ children }: { children: ReactNode }) {
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [images, setImages] = useState<MarkerImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [nextMarkerId, setNextMarkerId] = useState(1);
  const [nextImageId, setNextImageId] = useState(1);

  const run = useCallback(async <T,>(operation: () => Promise<T>): Promise<T> => {
    setIsLoading(true);
    setError(null);
    try {
      return await operation();
    } catch (e) {
      const normalized = e instanceof Error ? e : new Error(String(e));
      setError(normalized);
      throw normalized;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addMarker = useCallback(
    (latitude: number, longitude: number) =>
      run(async () => {
        const id = nextMarkerId;
        const marker: Marker = {
          id,
          latitude,
          longitude,
          createdAt: new Date().toISOString(),
        };
        setMarkers((current) => [...current, marker]);
        setNextMarkerId((current) => current + 1);
        return id;
      }),
    [nextMarkerId, run],
  );

  const deleteMarker = useCallback(
    (id: number) =>
      run(async () => {
        setMarkers((current) => current.filter((marker) => marker.id !== id));
        setImages((current) => current.filter((image) => image.markerId !== id));
      }),
    [run],
  );

  const addImage = useCallback(
    (markerId: number, uri: string) =>
      run(async () => {
        const image: MarkerImage = {
          id: nextImageId,
          markerId,
          uri,
          createdAt: new Date().toISOString(),
        };
        setImages((current) => [...current, image]);
        setNextImageId((current) => current + 1);
      }),
    [nextImageId, run],
  );

  const deleteImage = useCallback(
    (id: number) =>
      run(async () => {
        setImages((current) => current.filter((image) => image.id !== id));
      }),
    [run],
  );

  const getMarkers = useCallback(async () => markers, [markers]);
  const getMarkerImages = useCallback(
    async (markerId: number) => images.filter((image) => image.markerId === markerId),
    [images],
  );
  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<MarkersContextValue>(
    () => ({
      markers,
      images,
      isLoading,
      error,
      addMarker,
      deleteMarker,
      addImage,
      deleteImage,
      getMarkers,
      getMarkerImages,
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
      getMarkers,
      getMarkerImages,
      clearError,
    ],
  );

  return <MarkersContext.Provider value={value}>{children}</MarkersContext.Provider>;
}

/** Хук доступа к хранилищу маркеров. */
export function useMarkers(): MarkersContextValue {
  const context = useContext(MarkersContext);
  if (!context) {
    throw new Error('useMarkers must be used inside a MarkersProvider');
  }
  return context;
}
