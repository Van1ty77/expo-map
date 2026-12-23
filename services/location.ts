import * as Location from 'expo-location';

/**
 * Сервис геолокации.
 *
 * Тонкая обёртка над `expo-location`: экраны и хуки не работают
 * с нативным API напрямую.
 */

/** Параметры отслеживания местоположения. */
export interface LocationConfig {
  /** Точность позиционирования. */
  accuracy: Location.Accuracy;
  /** Как часто обновлять местоположение (мс). */
  timeInterval: number;
  /** Минимальное расстояние между обновлениями (м). */
  distanceInterval: number;
}

/** Состояние отслеживания местоположения. */
export interface LocationState {
  /** Последняя известная позиция. */
  location: Location.LocationObject | null;
  /** Текст последней ошибки (или `null`). */
  errorMsg: string | null;
}

/** Значения по умолчанию: баланс точности и энергопотребления. */
export const LOCATION_CONFIG: LocationConfig = {
  accuracy: Location.Accuracy.Balanced,
  timeInterval: 5000,
  distanceInterval: 5,
};

/** Средний радиус Земли в метрах — используется в формуле Хаверсина. */
const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Запрашивает разрешение на доступ к местоположению.
 *
 * Бросает ошибку, если разрешение не выдано, — вызывающий код показывает
 * пользователю понятное сообщение.
 */
export async function requestLocationPermissions(): Promise<void> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    throw new Error('Службы геолокации выключены. Включите их в настройках устройства.');
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Доступ к местоположению не разрешён');
  }
}

/**
 * Подписывается на обновления местоположения.
 *
 * Возвращает подписку, её нужно снять (`subscription.remove()`) при размонтировании.
 */
export async function startLocationUpdates(
  onLocation: (location: Location.LocationObject) => void,
): Promise<Location.LocationSubscription> {
  return Location.watchPositionAsync(LOCATION_CONFIG, onLocation);
}

/**
 * Расстояние между двумя точками в метрах (формула Хаверсина).
 *
 * Формула работает на сфере и даёт достаточную точность
 * для задачи «близко ли я к метке».
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
}
