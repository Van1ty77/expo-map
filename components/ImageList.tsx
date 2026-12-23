import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { Colors } from '@/constants/Colors';
import type { MarkerImage } from '@/types';

type Props = {
  images: MarkerImage[];
  /** Открывает системный выбор изображения. */
  onAddImage?: () => void;
  /** Удаляет изображение из списка. */
  onDeleteImage?: (image: MarkerImage) => void;
  /** Блокирует кнопки во время длительной операции. */
  isBusy?: boolean;
  /** Идёт именно выбор файла — для подписи на кнопке. */
  isAdding?: boolean;
};

/**
 * Сетка изображений, привязанных к маркеру.
 *
 * Кнопка «Добавить изображение» вызывает системный диалог выбора
 * файла; обработка ошибок пикера выполняется на экране деталей.
 */
export default function ImageList({
  images,
  onAddImage,
  onDeleteImage,
  isBusy = false,
  isAdding = false,
}: Props) {
  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.addButton, isBusy && styles.addButtonDisabled]}
        onPress={onAddImage}
        disabled={isBusy || !onAddImage}>
        <Text style={styles.addButtonText}>
          {isAdding ? 'Добавление…' : '+ Добавить изображение'}
        </Text>
      </Pressable>

      {images.length === 0 ? (
        <Text style={styles.emptyText}>К этой метке пока не прикреплено ни одного изображения.</Text>
      ) : (
        <FlatList
          data={images}
          keyExtractor={(item) => String(item.id)}
          numColumns={3}
          scrollEnabled={false}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => (
            <View style={styles.cell}>
              <Image source={{ uri: item.uri }} style={styles.image} contentFit="cover" />
              {onDeleteImage ? (
                <Pressable
                  style={styles.deleteBadge}
                  onPress={() => onDeleteImage(item)}
                  hitSlop={6}
                  accessibilityLabel={`Удалить изображение ${item.id}`}>
                  <Text style={styles.deleteBadgeText}>✕</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  addButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: Colors.accent,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  content: {
    gap: 8,
  },
  row: {
    gap: 8,
  },
  cell: {
    // Фиксированная ширина: при flex: 1 последний ряд из одной-двух фотографий
    // растянулся бы на всю ширину экрана.
    width: '31%',
    aspectRatio: 1,
    marginBottom: 8,
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    backgroundColor: Colors.surfaceVariant,
  },
  deleteBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.overlay,
  },
  deleteBadgeText: {
    color: '#fff',
    fontSize: 13,
    lineHeight: 15,
  },
});
