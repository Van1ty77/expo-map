import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker as MapMarker, type LongPressEvent, type Region } from 'react-native-maps';

import { Colors } from '@/constants/Colors';
import type { LatLng, Marker as MarkerModel } from '@/types';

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
};

/** Через сколько миллисекунд считаем, что карта не загрузилась. */
const LOAD_TIMEOUT_MS = 15_000;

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
}: Props) {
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

  return (
    <View style={styles.container}>
      <MapView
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
            onPress={() => onMarkerPress?.(marker.id)}
          />
        ))}

        {userLocation ? (
          <MapMarker
            coordinate={userLocation}
            title="Вы здесь"
            pinColor={Colors.accent}
            zIndex={999}
          />
        ) : null}
      </MapView>

      {!isReady ? (
        <View style={styles.loader} pointerEvents="none">
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={styles.loaderText}>Загрузка карты…</Text>
        </View>
      ) : null}

      {mapError ? (
        <View style={styles.errorBox} pointerEvents="none">
          <Text style={styles.errorText}>{mapError}</Text>
        </View>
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
    top: 48,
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
});
