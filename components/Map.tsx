import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker as MapMarker, type LongPressEvent, type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/Colors';
import type { LatLng, Marker as MarkerModel } from '@/types';

const UserLocationIcon = require('@/assets/images/user-location.png');

type Props = {
  /** Все сохранённые маркеры. */
  markers: MarkerModel[];
  /** Текущая позиция пользователя. */
  userLocation?: LatLng | null;
  /** Регион, открытый при старте приложения. */
  initialRegion?: Region;
  /** Долгое нажатие по карте — создание нового маркера. */
  onMapLongPress?: (coordinate: LatLng) => void;
  /** Нажатие по маркеру — открытие экрана деталей. */
  onMarkerPress?: (id: number) => void;
  /** Высота панели снизу — кнопка «к текущей позиции» должна быть над ней. */
  bottomOffset?: number;
};

/** Через сколько миллисекунд считаем, что карта не загрузилась. */
const LOAD_TIMEOUT_MS = 15_000;

/** Насколько приблизить карту, когда показываем текущую позицию. */
const FOCUS_DELTA = 0.01;

/**
 * Обёртка над `react-native-maps`.
 *
 * Компонент отвечает только за отображение: вся логика (создание маркера,
 * навигация, обработка ошибок) находится на экране `app/index.tsx`.
 */
export default function Map({
  markers,
  userLocation = null,
  initialRegion,
  onMapLongPress,
  onMarkerPress,
  bottomOffset = 0,
}: Props) {
  const mapRef = useRef<MapView>(null);
  const insets = useSafeAreaInsets();
  const [isReady, setIsReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const handleLongPress = useCallback(
    (event: LongPressEvent) => {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      onMapLongPress?.({ latitude, longitude });
    },
    [onMapLongPress],
  );

  // Если карта так и не сообщила о готовности — показываем понятное сообщение.
  useEffect(() => {
    if (isReady) {
      return;
    }
    const timer = setTimeout(
      () => setMapError('Карта не загрузилась. Проверьте подключение к интернету.'),
      LOAD_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [isReady]);

  const focusUserLocation = useCallback(() => {
    if (!userLocation) {
      return;
    }
    mapRef.current?.animateToRegion(
      {
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        latitudeDelta: FOCUS_DELTA,
        longitudeDelta: FOCUS_DELTA,
      },
      300,
    );
  }, [userLocation]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        onMapReady={() => {
          setIsReady(true);
          setMapError(null);
        }}
        onLongPress={handleLongPress}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        loadingBackgroundColor={Colors.surfaceVariant}
        loadingIndicatorColor={Colors.accent}
      >
        {markers.map((marker) => (
          <MapMarker
            key={marker.id}
            coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
            title={`Метка #${marker.id}`}
            description={`${marker.latitude.toFixed(5)}, ${marker.longitude.toFixed(5)}`}
            pinColor={marker.color}
            onPress={() => onMarkerPress?.(marker.id)}
          />
        ))}

        {userLocation ? (
          <MapMarker coordinate={userLocation} title="Вы здесь" zIndex={999}>
            <View style={styles.userMarker}>
              <Image source={UserLocationIcon} style={styles.userMarkerIcon} />
            </View>
          </MapMarker>
        ) : null}
      </MapView>

      {!isReady ? (
        <View style={styles.loader} pointerEvents="none">
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={styles.loaderText}>Загрузка карты…</Text>
        </View>
      ) : null}

      {mapError ? (
        <View style={[styles.errorBox, { top: insets.top + 56 }]} pointerEvents="none">
          <Text style={styles.errorText}>{mapError}</Text>
        </View>
      ) : null}

      {userLocation ? (
        <Pressable
          style={[styles.myLocationButton, { bottom: bottomOffset + 16 }]}
          onPress={focusUserLocation}
          accessibilityLabel="Перейти к текущей позиции">
          <View style={styles.myLocationIcon}>
            <View style={styles.myLocationDot} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  loader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceVariant,
  },
  loaderText: {
    marginTop: 12,
    color: Colors.accent,
    fontSize: 15,
  },
  errorBox: {
    position: 'absolute',
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.overlay,
  },
  errorText: {
    color: '#fff',
    fontSize: 14,
  },
  myLocationButton: {
    position: 'absolute',
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  myLocationIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 3,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myLocationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accent,
  },
  // Метка «Вы здесь»: заметно больше обычных меток и со своим значком.
  userMarker: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 5,
  },
  userMarkerIcon: {
    width: 44,
    height: 44,
  },
});
