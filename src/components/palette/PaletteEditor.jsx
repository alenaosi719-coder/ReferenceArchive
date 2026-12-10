import { useState, useCallback } from 'react';
import { Flex, Text, Button } from '@mantine/core';
import { Crosshair } from 'lucide-react';
import PaletteColorSwatch from './PaletteColorSwatch';
import {
  removeColorFromPalette,
  MAX_PALETTE_COLORS,
  MIN_PALETTE_COLORS,
} from '../../utils/paletteUtils';

/**
 * PaletteEditor — компонент ручного редактирования палитры.
 *
 * Props:
 * - palette: Array<{ id, hex, source }> — текущая палитра
 * - onChange: (newPalette) => void — callback при изменении
 * - disabled?: boolean — необязательный флаг блокировки
 * - onEyedropperStart?: () => void — callback для начала eyedropper
 * - eyedropperActive?: boolean — активен ли eyedropper
 */
export default function PaletteEditor({ palette, onChange, disabled = false, onEyedropperStart, eyedropperActive = false }) {
  const currentCount = Array.isArray(palette) ? palette.length : 0;
  const isFull = currentCount >= MAX_PALETTE_COLORS;

  // ------------------------------------------------------------------
  // Удаление цвета
  // ------------------------------------------------------------------

  const handleDeleteColor = useCallback((colorId) => {
    const result = removeColorFromPalette(palette || [], colorId);
    if (!result.error) {
      onChange(result.palette);
    }
  }, [palette, onChange]);

  // ------------------------------------------------------------------
  // Рендер
  // ------------------------------------------------------------------

  const needsMoreColors = currentCount < MIN_PALETTE_COLORS;
  const justEnough = currentCount >= MIN_PALETTE_COLORS && currentCount < MAX_PALETTE_COLORS;

  return (
    <Flex direction="column" gap="sm">
      {/* Заголовок с количеством */}
      <Flex align="center" justify="space-between">
        <Text c="textSecondary" size="sm" weight={500}>
          Цветовая палитра
        </Text>
        <Text c="textMuted" size="xs">
          {currentCount} из {MAX_PALETTE_COLORS}
        </Text>
      </Flex>

      {/* Предупреждения */}
      {needsMoreColors && (
        <Text c="var(--ra-error)" size="xs">
          Необходимо минимум {MIN_PALETTE_COLORS} цветов для сохранения. Добавлено ещё {MIN_PALETTE_COLORS - currentCount}.
        </Text>
      )}
      {justEnough && (
        <Text c="var(--ra-warning)" size="xs">
          Добавлено ещё {MAX_PALETTE_COLORS - currentCount} цвет(а) для достижения максимума.
        </Text>
      )}

      {/* Список цветов */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        {palette && Array.isArray(palette) && palette.map((color, index) => (
          <PaletteColorSwatch
            key={color.id}
            color={color}
            index={index}
            totalCount={palette.length}
            onDelete={handleDeleteColor}
            disabled={disabled}
          />
        ))}
      </div>

      {/* Кнопка пипетки */}
      {onEyedropperStart && (
        <Button
          leftSection={<Crosshair size={16} />}
          onClick={onEyedropperStart}
          disabled={disabled || eyedropperActive || isFull}
          size="sm"
          variant="outline"
          style={{
            borderColor: eyedropperActive ? 'var(--ra-accent-secondary)' : undefined,
            color: eyedropperActive ? 'var(--ra-accent-secondary)' : undefined,
          }}
          title="Выбрать цвет с изображения"
        >
          Пипетка
        </Button>
      )}
    </Flex>
  );
}
