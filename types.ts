/**
 * Общие типы приложения «Карта меток».
 *
 * Здесь только интерфейсы данных (маркер, изображение) и параметры навигации.
 */

/** Координаты точки на карте. */
export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Маркер, сохранённый пользователем на карте. */
export interface Marker extends LatLng {
  id: number;
  /** Цвет метки на карте. */
  color: string;
  createdAt: string;
}

/** Изображение, привязанное к конкретному маркеру. */
export interface MarkerImage {
  id: number;
  markerId: number;
  uri: string;
  createdAt: string;
}

/**
 * Параметры маршрута экрана деталей маркера (`/marker/[id]`).
 *
 * Это type, а не interface: только type-алиасы подходят под
 * `Record<string, string | string[] | undefined>` из `useLocalSearchParams`.
 */
export type MarkerDetailsParams = {
  id: string;
};
