import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/Colors';
import type { Marker } from '@/types';

type Props = {
  markers: Marker[];
  /** id маркера, который сейчас выделен на карте. */
  selectedId?: number | null;
  /** Нажатие на маркер в списке. */
  onSelect?: (marker: Marker) => void;
  /** Удаление маркера из списка. */
  onDelete?: (marker: Marker) => void;
};

/**
 * Горизонтальный список сохранённых маркеров.
 *
 * Отображается поверх карты внизу экрана — помогает быстро перейти
 * к нужной точке, не разыскивая её на карте вручную.
 */
export default function MarkerList({ markers, selectedId = null, onSelect, onDelete }: Props) {
  if (markers.length === 0) {
    return (
      <View style={[styles.container, styles.empty]}>
        <Text style={styles.emptyText}>
          Меток пока нет. Долгое нажатие по карте создаёт новую метку.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={markers}
        keyExtractor={(item) => String(item.id)}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <View style={[styles.card, item.id === selectedId && styles.cardSelected]}>
            <Pressable onPress={() => onSelect?.(item)} style={styles.cardBody}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <View>
                <Text style={styles.title}>#{item.id}</Text>
                <Text style={styles.coordinates}>
                  {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                </Text>
              </View>
            </Pressable>
            {onDelete ? (
              <Pressable
                onPress={() => onDelete(item)}
                hitSlop={8}
                style={styles.deleteButton}
                accessibilityLabel={`Удалить метку ${item.id}`}>
                <Text style={styles.deleteText}>✕</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingVertical: 12,
    minHeight: 84,
    justifyContent: 'center',
  },
  empty: {
    paddingHorizontal: 16,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  content: {
    paddingHorizontal: 12,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cardSelected: {
    borderColor: Colors.accent,
  },
  cardBody: {
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  coordinates: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  deleteButton: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  deleteText: {
    fontSize: 15,
    color: Colors.danger,
  },
});
