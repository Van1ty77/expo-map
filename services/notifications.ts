import * as Notifications from 'expo-notifications';
import type * as Location from 'expo-location';

import { calculateDistance } from './location';
import type { Marker } from '@/types';

/**
 * Сервис локальных уведомлений.
 *
 * Ключевая идея — `NotificationManager` хранит в памяти, какие уведомления
 * уже показаны. Благодаря этому повторное попадание в зону метки не порождает
 * второе уведомление, а выход из зоны снимает показанное уведомление.
 */

/** Радиус зоны интереса вокруг метки, метры. */
export const PROXIMITY_THRESHOLD_METERS = 100;

/** Активное (показанное) уведомление для конкретной метки. */
export interface ActiveNotification {
  markerId: number;
  notificationId: string;
  timestamp: number;
}

/**
 * Показывает уведомления о приближении к меткам.
 *
 * Экземпляр живёт всё время работы приложения, поэтому его состояние
 * (карта активных уведомлений) переживает перерисовки экранов.
 */
export class NotificationManager {
  private activeNotifications = new Map<number, ActiveNotification>();

  /** Показывает уведомление о метке, если для неё ещё не было уведомления. */
  async showNotification(marker: Marker): Promise<void> {
    if (this.activeNotifications.has(marker.id)) {
      // Уведомление по этой метке уже показано — дубликат не создаём.
      return;
    }

    // Запись ставим до await: иначе два параллельных вызова успеют пройти
    // проверку выше и покажут дубликат.
    const reservation: ActiveNotification = {
      markerId: marker.id,
      notificationId: '',
      timestamp: Date.now(),
    };
    this.activeNotifications.set(marker.id, reservation);

    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Вы рядом с меткой!',
          body: `Вы находитесь рядом с сохранённой точкой #${marker.id}.`,
          data: { markerId: marker.id },
        },
        trigger: null, // показать немедленно
      });

      if (this.activeNotifications.get(marker.id) !== reservation) {
        // Пока мы показывали уведомление, метку убрали из зоны — оно уже не нужно.
        await Notifications.dismissNotificationAsync(notificationId).catch(() => {});
        return;
      }

      this.activeNotifications.set(marker.id, {
        markerId: marker.id,
        notificationId,
        timestamp: Date.now(),
      });
    } catch (e) {
      if (this.activeNotifications.get(marker.id) === reservation) {
        this.activeNotifications.delete(marker.id);
      }
      throw e;
    }
  }

  /** Снимает уведомление метки и забывает о нём. */
  async removeNotification(markerId: number): Promise<void> {
    const notification = this.activeNotifications.get(markerId);
    if (!notification) {
      return;
    }
    if (notification.notificationId) {
      try {
        await Notifications.dismissNotificationAsync(notification.notificationId);
      } catch {
        // Уведомление могло быть уже закрыто пользователем — это не ошибка.
      }
    }
    this.activeNotifications.delete(markerId);
  }

  /** Идентификаторы меток с активными уведомлениями. */
  getActiveMarkerIds(): number[] {
    return [...this.activeNotifications.keys()];
  }
}

/** Общий менеджер уведомлений приложения. */
export const notificationManager = new NotificationManager();

/**
 * Настраивает показ уведомлений, когда приложение находится на переднем плане.
 *
 * По документации Expo обработчик должен быть установлен до первого показа
 * уведомления, поэтому он регистрируется на уровне модуля.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Запрашивает разрешение на показ уведомлений. Возвращает `true`, если оно есть. */
export async function requestNotificationPermissions(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Проверяет, находится ли пользователь рядом с метками.
 *
 * - рядом с меткой → показываем уведомление (не чаще одного раза на метку);
 * - не рядом → снимаем ранее показанное уведомление;
 * - метка исчезла из списка → её уведомление тоже снимается.
 */
export async function checkProximity(
  userLocation: Location.LocationObject | null,
  markers: Marker[],
): Promise<void> {
  // Метки, которых больше нет, — снимаем их уведомления.
  const actualIds = new Set(markers.map((marker) => marker.id));
  const removedIds = notificationManager.getActiveMarkerIds().filter((id) => !actualIds.has(id));
  await Promise.all(removedIds.map((id) => notificationManager.removeNotification(id)));

  if (!userLocation) {
    return;
  }

  for (const marker of markers) {
    const distance = calculateDistance(
      userLocation.coords.latitude,
      userLocation.coords.longitude,
      marker.latitude,
      marker.longitude,
    );

    if (distance <= PROXIMITY_THRESHOLD_METERS) {
      await notificationManager.showNotification(marker);
    } else {
      await notificationManager.removeNotification(marker.id);
    }
  }
}
