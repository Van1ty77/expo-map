/**
 * Общие типы приложения «Карта меток».
 *
 * Здесь собраны интерфейсы данных (маркеры, изображения), типы навигации
 * и единая модель ошибок, которую используют сервисы и контексты.
 */

/** Координаты точки на карте. */
export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Видимый регион карты: центр и масштаб. */
export interface MapRegion extends LatLng {
  latitudeDelta: number;
  longitudeDelta: number;
}

/** Маркер, сохранённый пользователем на карте. */
export interface Marker extends LatLng {
  id: number;
  createdAt: string;
}

/** Изображение, привязанное к конкретному маркеру. */
export interface MarkerImage {
  id: number;
  markerId: number;
  uri: string;
  createdAt: string;
}

/** Параметры маршрута экрана деталей маркера (`/marker/[id]`). */
export interface MarkerDetailsParams {
  id: string;
}

/** Описание всех маршрутов приложения и их параметров. */
export interface AppRoutes {
  '/': undefined;
  '/marker/[id]': MarkerDetailsParams;
}

/** Машиночитаемый код ошибки — используется для выбора текста в UI. */
export type AppErrorCode =
  | 'image-picker'
  | 'navigation'
  | 'map'
  | 'database'
  | 'location'
  | 'notifications'
  | 'not-found'
  | 'unknown';

/** Ошибка приложения с машиночитаемым кодом и исходной причиной. */
export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly originalError?: unknown;

  constructor(code: AppErrorCode, message: string, originalError?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.originalError = originalError;
  }
}

/** Приводит любое исключение к AppError с заданным кодом. */
export function toAppError(code: AppErrorCode, error: unknown, message: string): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const detail = error instanceof Error ? error.message : String(error);
  return new AppError(code, `${message}: ${detail}`, error);
}
