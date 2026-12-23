import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';

import { requestLocationPermissions, startLocationUpdates } from '@/services/location';

export interface UseUserLocationResult {
  /** Последняя известная позиция пользователя. */
  location: Location.LocationObject | null;
  /** Текст последней ошибки (или `null`). */
  errorMsg: string | null;
}

/**
 * Отслеживает местоположение пользователя, пока компонент смонтирован.
 *
 * Подписка снимается при размонтировании — иначе GPS-сенсор продолжал бы
 * работать в фоне и разряжать батарею.
 */
export function useUserLocation(enabled = true): UseUserLocationResult {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;

    const setup = async () => {
      try {
        await requestLocationPermissions();
        const subscription = await startLocationUpdates((nextLocation) => {
          if (!cancelled) {
            setLocation(nextLocation);
            setErrorMsg(null);
          }
        });

        if (cancelled) {
          subscription.remove();
          return;
        }
        subscriptionRef.current = subscription;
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
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
    };
  }, [enabled]);

  return { location, errorMsg };
}
