import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import ImageList from '@/components/ImageList';
import { Colors } from '@/constants/Colors';
import { useDatabase } from '@/contexts/DatabaseContext';
import { MARKER_COLORS } from '@/database/schema';
import { getErrorMessage } from '@/utils';
import type { MarkerDetailsParams, MarkerImage } from '@/types';

export default function MarkerDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<MarkerDetailsParams>();
  const { markers, images, addImage, deleteImage, deleteMarker, updateMarkerColor, isLoading } =
    useDatabase();
  const [isPicking, setIsPicking] = useState(false);

  const markerId = Number(params.id);
  const marker = markers.find((item) => item.id === markerId);
  const markerImages = images.filter((image) => image.markerId === markerId);

  const handleAddImage = useCallback(async () => {
    setIsPicking(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Нет доступа к галерее',
          'Разрешите доступ к фото в настройках устройства, чтобы прикреплять изображения к метке.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];
      if (!asset?.uri) {
        throw new Error('Пикер не вернул ссылку на изображение.');
      }

      await addImage(markerId, asset.uri);
    } catch (e) {
      Alert.alert('Не удалось выбрать изображение', getErrorMessage(e));
    } finally {
      setIsPicking(false);
    }
  }, [addImage, markerId]);

  const handleDeleteImage = useCallback(
    (image: MarkerImage) => {
      Alert.alert('Удалить изображение?', 'Изображение будет удалено из этой метки.', [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => {
            deleteImage(image.id).catch((e) =>
              Alert.alert('Не удалось удалить изображение', getErrorMessage(e)),
            );
          },
        },
      ]);
    },
    [deleteImage],
  );

  const handleChangeColor = useCallback(
    (color: string) => {
      if (!marker) {
        return;
      }
      updateMarkerColor(marker.id, color).catch((e) =>
        Alert.alert('Не удалось поменять цвет', getErrorMessage(e)),
      );
    },
    [marker, updateMarkerColor],
  );

  const goToMap = useCallback(() => {
    try {
      router.dismissTo('/');
    } catch (e) {
      Alert.alert('Ошибка навигации', getErrorMessage(e, 'Не удалось вернуться к карте.'));
    }
  }, [router]);

  const handleDeleteMarker = useCallback(() => {
    Alert.alert('Удалить метку?', 'Метка и все её изображения будут удалены.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          deleteMarker(markerId)
            .then(() => goToMap())
            .catch((e) => Alert.alert('Не удалось удалить метку', getErrorMessage(e)));
        },
      },
    ]);
  }, [deleteMarker, markerId, goToMap]);

  // База ещё открывается — показываем загрузку, а не «метка не найдена».
  if (isLoading && markers.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  if (!marker) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFoundTitle}>Метка не найдена</Text>
        <Text style={styles.notFoundText}>
          Метка с идентификатором «{params.id ?? ''}» не существует или была удалена.
        </Text>
        <Text style={styles.link} onPress={goToMap}>
          Вернуться к карте
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.infoCard}>
        <Text style={styles.title}>Метка #{marker.id}</Text>
        <Text style={styles.label}>Координаты</Text>
        <Text style={styles.value}>
          {marker.latitude.toFixed(6)}, {marker.longitude.toFixed(6)}
        </Text>
        <Text style={styles.label}>Создана</Text>
        <Text style={styles.value}>{new Date(marker.createdAt).toLocaleString('ru-RU')}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Цвет метки</Text>
        <View style={styles.palette}>
          {MARKER_COLORS.map((color) => (
            <Pressable
              key={color}
              style={[styles.swatch, { backgroundColor: color }]}
              onPress={() => handleChangeColor(color)}
              accessibilityLabel={`Цвет ${color}`}>
              {color === marker.color ? <View style={styles.swatchMark} /> : null}
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Изображения</Text>
        <ImageList
          images={markerImages}
          onAddImage={handleAddImage}
          onDeleteImage={handleDeleteImage}
          isBusy={isPicking || isLoading}
          isAdding={isPicking}
        />
      </View>

      <Text style={styles.dangerLink} onPress={handleDeleteMarker}>
        Удалить метку
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  content: {
    padding: 16,
    gap: 20,
    paddingBottom: 40,
  },
  infoCard: {
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  value: {
    fontSize: 15,
    marginBottom: 8,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  palette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchMark: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  dangerLink: {
    color: Colors.danger,
    fontSize: 15,
    textAlign: 'center',
    paddingVertical: 12,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  notFoundText: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  link: {
    fontSize: 15,
    color: Colors.accent,
    textDecorationLine: 'underline',
  },
});
