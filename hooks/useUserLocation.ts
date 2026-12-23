import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';

import {
  requestLocationPermissions,
  startLocationUpdates,
  type LocationState,
} from '@/services/location';

export interface UseUserLocationResult extends LocationState {
  /** Повторить запрос разрешения и подписку на местоположение. */
  retry: () => void;
}

/**
 * Отслеживает местоположение пользователя, пока компонент смонтирован.
 *
 * Подписка снимается при размонтировании — иначе GPS-сенсор продолжал бы
 * работать в фоне и разряжать батарею.
 */
export function useUserLocation(): UseUserLocationResult {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    const setup = async () => {
      try {
        await requestLocationPermissions();
        const activeSubscription = await startLocationUpdates((nextLocation) => {
          if (!cancelled) {
            setLocation(nextLocation);
            setErrorMsg(null);
          }
        });

        if (cancelled) {
          activeSubscription.remove();
          return;
        }
        subscription = activeSubscription;
      } catch (e) {
        if (!cancelled) {
          setErrorMsg(
            e instanceof Error
              ? e.message
              : 'Не удалось определить местоположение. Проверьте настройки геолокации.',
          );
        }
      }
    };

    setup();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [attempt]);

  // Повторная попытка: пользователь мог включить геолокацию в настройках.
  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  return { location, errorMsg, retry };
}
