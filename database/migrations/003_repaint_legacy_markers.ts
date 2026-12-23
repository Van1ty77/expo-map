import { DEFAULT_MARKER_COLOR, LEGACY_DEFAULT_MARKER_COLOR, TABLES } from '../schema';

/**
 * Миграция №3 — перекрашиваем метки, созданные старым цветом.
 *
 * Раньше цвет новой метки совпадал с цветом метки «Вы здесь», и такие метки
 * путались с ней. Теперь этот цвет в палитре не используется, поэтому старые
 * метки перекрашиваем в новый цвет по умолчанию.
 */
export const migration3 = {
  version: 3,
  name: '003_repaint_legacy_markers',
  statements: `UPDATE ${TABLES.markers}
    SET color = '${DEFAULT_MARKER_COLOR}'
    WHERE color = '${LEGACY_DEFAULT_MARKER_COLOR}';`,
};
