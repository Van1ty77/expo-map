import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

import {
  requestLocationPermissions,
  startLocationUpdates,
  type LocationState,
} from '@/services/location';

/**
 * Отслеживает местоположение пользователя, пока компонент смонтирован.
 *
 * Подписка снимается при размонтировании — иначе GPS-сенсор продолжал бы
 * работать в фоне и разряжать батарею.
 */
export function useUserLocation(): LocationState {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
  }, []);

  return { location, errorMsg };
}
