import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Map from '@/components/Map';
import MarkerList from '@/components/MarkerList';
import { Colors } from '@/constants/Colors';
import { useDatabase } from '@/contexts/DatabaseContext';
import { useUserLocation } from '@/hooks/useUserLocation';
import { checkProximity, requestNotificationPermissions } from '@/services/notifications';
import { getErrorMessage } from '@/utils';
import type { LatLng, Marker } from '@/types';

const DEFAULT_REGION = {
  latitude: 55.7558,
  longitude: 37.6173,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

/** Версия приложения — показывается вверху экрана, чтобы видеть, какой код запущен. */
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

/** Текст подсказки над картой. */
function getHintText(
  isLoading: boolean,
  hasLocation: boolean,
  locationFailed: boolean,
  notificationsEnabled: boolean | null,
): string {
  if (isLoading) {
    return 'Сохранение…';
  }
  if (locationFailed) {
    return 'Не удалось определить местоположение';
  }
  if (notificationsEnabled === false) {
    return 'Уведомления отключены — разрешите их в настройках';
  }
  if (!hasLocation) {
    return 'Определяем местоположение…';
  }
  return 'Долгое нажатие по карте создаёт метку';
}

export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { markers, addMarker, deleteMarker, isLoading, error, clearError, retryInit } =
    useDatabase();
  const { location, errorMsg: locationError, retry: retryLocation } = useUserLocation();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean | null>(null);
  const [panelHeight, setPanelHeight] = useState(0);

  // Разрешение на уведомления запрашивается один раз при запуске экрана.
  useEffect(() => {
    requestNotificationPermissions()
      .then(setNotificationsEnabled)
      .catch((e) => {
        if (__DEV__) {
          console.log('[notifications] не удалось запросить разрешение', e);
        }
      });
  }, []);

  // Каждый новый отсчёт координат — повод проверить близость к меткам.
  // Проверяем только если уведомления разрешены, иначе их не показать.
  useEffect(() => {
    if (!location || !notificationsEnabled) {
      return;
    }
    checkProximity(location, markers).catch((e) => {
      if (__DEV__) {
        console.log('[notifications] ошибка проверки близости', e);
      }
    });
  }, [location, markers, notificationsEnabled]);

  const openMarker = useCallback(
    (id: number) => {
      setSelectedId(id);
      try {
        router.push(`/marker/${id}`);
      } catch (e) {
        Alert.alert('Ошибка навигации', getErrorMessage(e, 'Не удалось открыть экран метки.'));
      }
    },
    [router],
  );

  const handleLongPress = useCallback(
    async (coordinate: LatLng) => {
      try {
        const id = await addMarker(coordinate.latitude, coordinate.longitude);
        setSelectedId(id);
      } catch (e) {
        Alert.alert('Не удалось создать метку', getErrorMessage(e));
      }
    },
    [addMarker],
  );

  const handleSelectFromList = useCallback(
    (marker: Marker) => {
      openMarker(marker.id);
    },
    [openMarker],
  );

  const handleDelete = useCallback(
    (marker: Marker) => {
      Alert.alert('Удалить метку?', `Метка #${marker.id} и её изображения будут удалены.`, [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => {
            deleteMarker(marker.id).catch((e) =>
              Alert.alert('Не удалось удалить метку', getErrorMessage(e)),
            );
          },
        },
      ]);
    },
    [deleteMarker],
  );

  const handlePanelLayout = useCallback((event: LayoutChangeEvent) => {
    setPanelHeight(event.nativeEvent.layout.height);
  }, []);

  const userLocation = location
    ? { latitude: location.coords.latitude, longitude: location.coords.longitude }
    : null;

  const errorMessage = locationError ?? error?.message ?? null;
  const onRetry = locationError ? retryLocation : error ? retryInit : undefined;

  return (
    <View style={styles.container}>
      <Map
        markers={markers}
        userLocation={userLocation}
        initialRegion={DEFAULT_REGION}
        onMapLongPress={handleLongPress}
        onMarkerPress={openMarker}
        bottomOffset={panelHeight}
      />

      <View style={[styles.hint, { top: insets.top + 12 }]} pointerEvents="none">
        <Text style={styles.hintText}>
          {getHintText(isLoading, location !== null, locationError !== null, notificationsEnabled)}
        </Text>
        <Text style={styles.versionText}>v{APP_VERSION}</Text>
      </View>

      {errorMessage ? (
        <View style={[styles.errorBanner, { bottom: panelHeight + 12 }]}>
          <Text style={styles.errorText} numberOfLines={2}>
            {errorMessage}
          </Text>
          {onRetry ? (
            <Text style={styles.retryText} onPress={onRetry}>
              Повторить
            </Text>
          ) : null}
          {error ? (
            <Text style={styles.errorClose} onPress={clearError}>
              ✕
            </Text>
          ) : null}
        </View>
      ) : null}

      <View
        style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 8) }]}
        onLayout={handlePanelLayout}>
        <MarkerList
          markers={markers}
          selectedId={selectedId}
          onSelect={handleSelectFromList}
          onDelete={handleDelete}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surfaceVariant,
  },
  hint: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Colors.overlay,
  },
  hintText: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    textAlign: 'center',
  },
  versionText: {
    color: '#ffffff',
    fontSize: 11,
    opacity: 0.7,
  },
  errorBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.overlay,
  },
  errorText: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
  },
  retryText: {
    color: '#ffd33d',
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  errorClose: {
    color: '#fff',
    fontSize: 16,
    paddingHorizontal: 6,
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
