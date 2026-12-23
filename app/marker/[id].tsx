import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import ImageList from '@/components/ImageList';
import { Colors } from '@/constants/Colors';
import { useDatabase } from '@/contexts/DatabaseContext';
import type { MarkerImage } from '@/types';

export default function MarkerDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const { markers, images, addImage, deleteImage, deleteMarker, isLoading } = useDatabase();
  const [isPicking, setIsPicking] = useState(false);

  const markerId = useMemo(() => {
    const parsed = Number(params.id);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [params.id]);

  const marker = useMemo(
    () => (markerId === null ? undefined : markers.find((item) => item.id === markerId)),
    [markers, markerId],
  );

  const markerImages = useMemo(
    () => (markerId === null ? [] : images.filter((image) => image.markerId === markerId)),
    [images, markerId],
  );

  const handleAddImage = useCallback(async () => {
    if (markerId === null) {
      return;
    }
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
      Alert.alert(
        'Не удалось выбрать изображение',
        e instanceof Error ? e.message : 'Произошла неизвестная ошибка.',
      );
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
              Alert.alert(
                'Не удалось удалить изображение',
                e instanceof Error ? e.message : 'Произошла неизвестная ошибка.',
              ),
            );
          },
        },
      ]);
    },
    [deleteImage],
  );

  const handleDeleteMarker = useCallback(() => {
    if (markerId === null) {
      return;
    }
    Alert.alert('Удалить метку?', 'Метка и все её изображения будут удалены.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          deleteMarker(markerId)
            .then(() => router.back())
            .catch((e) =>
              Alert.alert(
                'Не удалось удалить метку',
                e instanceof Error ? e.message : 'Произошла неизвестная ошибка.',
              ),
            );
        },
      },
    ]);
  }, [deleteMarker, markerId, router]);

  if (markerId === null || !marker) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundTitle}>Метка не найдена</Text>
        <Text style={styles.notFoundText}>
          Метка с идентификатором «{String(params.id ?? '')}» не существует или была удалена.
        </Text>
        <Text style={styles.link} onPress={() => router.back()}>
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
        <Text style={styles.sectionTitle}>Изображения</Text>
        <ImageList
          images={markerImages}
          onAddImage={handleAddImage}
          onDeleteImage={handleDeleteImage}
          isBusy={isPicking || isLoading}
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
    color: Colors.light.icon,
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
  dangerLink: {
    color: Colors.danger,
    fontSize: 15,
    textAlign: 'center',
    paddingVertical: 12,
  },
  notFound: {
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
    color: Colors.light.icon,
    textAlign: 'center',
  },
  link: {
    fontSize: 15,
    color: Colors.accent,
    textDecorationLine: 'underline',
  },
});
