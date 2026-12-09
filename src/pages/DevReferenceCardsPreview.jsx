import { Flex, Text } from '@mantine/core';
import ReferenceCard from '../components/references/ReferenceCard';

/**
 * DevReferenceCardsPreview — предпросмотр карточек и masonry-сетки.
 *
 * Демонстрационный макет для визуальной проверки:
 * - Трёх пропорций изображений (vertical, square, landscape)
 * - Hover-состояний карточек
 * - Адаптивности masonry-сетки
 *
 * Данные статические, не сохраняются в IndexedDB.
 * Только для DEV-режима.
 *
 * CSS-стили подключены в main.jsx.
 */

const DEMO_CARDS = [
  {
    id: 1,
    title: 'Заброшенные пространства',
    aspect: 'vertical',
    meta: 'PROJECT / 001 · 20.11.2026',
  },
  {
    id: 2,
    title: 'Свет и композиция',
    aspect: 'landscape',
    meta: 'SECTION / 04 · 19.11.2026',
  },
  {
    id: 3,
    title: 'Текстуры бетона',
    aspect: 'square',
    meta: 'PROJECT / 001 · 18.11.2026',
  },
  {
    id: 4,
    title: 'Восточноевропейская архитектура',
    aspect: 'vertical',
    meta: 'SECTION / 04 · 17.11.2026',
  },
  {
    id: 5,
    title: 'Ржавчина и патина',
    aspect: 'landscape',
    meta: 'PROJECT / 001 · 16.11.2026',
  },
  {
    id: 6,
    title: 'Оконные проёмы',
    aspect: 'square',
    meta: 'SECTION / 04 · 15.11.2026',
  },
  {
    id: 7,
    title: 'Геометрия фасадов',
    aspect: 'vertical',
    meta: 'PROJECT / 002 · 14.11.2026',
  },
  {
    id: 8,
    title: 'Игры отражений',
    aspect: 'square',
    meta: 'SECTION / 07 · 13.11.2026',
  },
  {
    id: 9,
    title: 'Горизонты и линии',
    aspect: 'landscape',
    meta: 'PROJECT / 001 · 12.11.2026',
  },
];

export default function DevReferenceCardsPreview() {
  return (
    <div
      style={{
        height: '100%',
        overflowY: 'auto',
        padding: '32px 32px 48px 32px',
        backgroundColor: 'var(--ra-bg-main)',
        fontFamily: 'Exo2, -apple-system, BlinkMacSystemFont, sans-serif',
      }}
    >
      {/* Заголовок страницы */}
      <div style={{ marginBottom: '32px' }}>
        <Text
          size="h1"
          weight={400}
          c="textPrimary"
          style={{
            fontFamily: 'RussoOne, sans-serif',
            fontSize: '26px',
            marginBottom: '8px',
          }}
        >
          Предпросмотр карточек
        </Text>
        <Text size="sm" c="textMuted">
          Вертикальная (3:4) · Квадратная (1:1) · Горизонтальная (4:3)
        </Text>
      </div>

      {/* Masonry-сетка */}
      <div className="masonry-grid">
        {DEMO_CARDS.map(card => (
          <ReferenceCard
            key={card.id}
            title={card.title}
            aspect={card.aspect}
            meta={card.meta}
          />
        ))}
      </div>
    </div>
  );
}
