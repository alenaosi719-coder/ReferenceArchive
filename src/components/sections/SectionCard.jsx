import { Text, Image, Flex } from '@mantine/core';
import { Pencil, Trash2 } from 'lucide-react';

/**
 * SectionCard -- карточка раздела для экрана обзора разделов проекта.
 *
 * Верхняя строка: название раздела слева, количество референсов справа.
 * Ниже: до трёх миниатюр изображений.
 *
 * previews — массив URL-строк Object URL, созданных useSectionPreviews.
 * count — общее число референсов в разделе (из IndexedDB, без загрузки blob).
 *
 * Действия (onRename, onDelete):
 * - Иконки Pencil и Trash2 в section-card-header справа от счётчика.
 * - e.stopPropagation() prevents the card's onClick from firing.
 *
 * Кликабельна вся карточка, доступна с клавиатуры.
 *
 * ARCHITECTURE.md §13 — components/sections
 * DESIGN.md §7 — карточки и masonry-сетка
 */

/**
 * Функция склонения: 1 референс, 2 референса, 5 референсов.
 */
function pluralize(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const lastDigit = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (lastDigit > 1 && lastDigit < 5) return few;
  if (lastDigit === 1) return one;
  return many;
}

export default function SectionCard({
  section,
  previews,
  previewError,
  count,
  onClick,
  onRename,
  onDelete,
}) {
  return (
    <div
      className="section-card"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.(e);
        }
      }}
    >
      {/* Верхняя строка: название + количество */}
      <div className="section-card-header">
        <Text className="section-card-title">{section.name}</Text>
        <Flex align="center" gap="8">
          <Text className="section-card-count">
            {count ?? 0} {pluralize(count ?? 0, 'референс', 'референса', 'референсов')}
          </Text>
          {/* Кнопка переименования */}
          {onRename && (
            <Flex
              className="section-card-action"
              style={{
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                cursor: 'pointer',
                color: 'var(--ra-text-muted)',
                transition: 'color 0.2s, background-color 0.2s',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onRename(section);
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--ra-text-primary)';
                e.currentTarget.style.backgroundColor = 'var(--ra-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--ra-text-muted)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
              title="Переименовать"
            >
              <Pencil size={14} />
            </Flex>
          )}
          {/* Кнопка удаления */}
          {onDelete && (
            <Flex
              className="section-card-action"
              style={{
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                cursor: 'pointer',
                color: 'var(--ra-text-muted)',
                transition: 'color 0.2s, background-color 0.2s',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(section);
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--ra-error)';
                e.currentTarget.style.backgroundColor = 'var(--ra-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--ra-text-muted)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
              title="Удалить"
            >
              <Trash2 size={14} />
            </Flex>
          )}
        </Flex>
      </div>

      {/* Миниатюры — ниже строки заголовка */}
      <div className="section-card-previews">
        {previews.slice(0, 3).map((preview, index) => (
          <div key={index} className="section-preview-thumb">
            <Image src={preview} alt={section.name} fallbackSrc="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAQSURBVHgBAYkADep7bjkA" />
          </div>
        ))}
        {previews.length === 0 && (
          <Text className="section-card-empty">
            {previewError || 'Нет референсов'}
          </Text>
        )}
      </div>
    </div>
  );
}
