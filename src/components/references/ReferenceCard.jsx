import { useState } from 'react';
import { Flex, Text, ActionIcon } from '@mantine/core';
import { Pencil, Trash2 } from 'lucide-react';

/**
 * ReferenceCard — карточка референса.
 *
 * Согласно DESIGN.md §7 и PRD §3.5:
 * - Изображение с сохранением пропорций (object-fit: contain)
 * - Три пропорции: vertical 3:4, square 1:1, landscape 4:3
 * - Название под изображением (Exo 2, 14px, 600)
 * - Hover: border-color #641E35, transform translateY(-2px)
 * - border-radius: 8px, background: Surface (#17151A)
 *
 * Определение aspect:
 * - Если aspect передан явно (vertical | square | landscape) — используется без изменений.
 * - Если aspect не передан (undefined) — автоматически определяется
 *   через onLoad события отображаемого <img>.
 * - Если imageSrc отсутствует и aspect не передан — используется 'vertical' как fallback.
 * - PlaceholderSVG использует resolvedAspect.
 *
 * ARCHITECTURE.md §13 — components
 */

/* -----------------------------------------------------------
   SVG-заглушки для трёх пропорций (до загрузки реальных изображений)
   ----------------------------------------------------------- */

const PlaceholderSVG = ({ aspect }) => {
  const colors = {
    vertical: ['#1a1a1e', '#252128'],
    square: ['#1e1a1a', '#2a2528'],
    landscape: ['#1a1e1a', '#212825'],
  };

  const [c1, c2] = colors[aspect] || colors.square;

  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ opacity: 0.3 }}
    >
      <defs>
        <linearGradient id={`grad-${aspect}`} x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="48" height="48" fill={`url(#grad-${aspect})`} />
      <rect
        x="10"
        y="14"
        width="28"
        height="18"
        rx="2"
        stroke="#827984"
        strokeWidth="1.5"
        fill="none"
      />
      <circle cx="17" cy="21" r="2.5" stroke="#827984" strokeWidth="1" fill="none" />
      <path d="M10 32 L18 26 L24 30 L30 24 L38 32" stroke="#827984" strokeWidth="1" fill="none" />
    </svg>
  );
};

/* -----------------------------------------------------------
   Компонент карточки
   ----------------------------------------------------------- */

const ASPECT_CLASSES = {
  vertical: 'img-vertical',
  square: 'img-square',
  landscape: 'img-landscape',
};

const ASPECT_PLACEHOLDERS = {
  vertical: 'vertical',
  square: 'square',
  landscape: 'landscape',
};

/**
 * Определяет пропорцию изображения по naturalWidth / naturalHeight.
 * @param {number} naturalWidth
 * @param {number} naturalHeight
 * @returns {'vertical'|'square'|'landscape'}
 */
function resolveAspectFromSize(naturalWidth, naturalHeight) {
  const ratio = naturalWidth / naturalHeight;
  if (ratio > 1.15) return 'landscape';
  if (ratio < 0.85) return 'vertical';
  return 'square';
}

/**
 * @typedef {Object} ReferenceCardProps
 * @property {string} title — Название референса (обязательное)
 * @property {'vertical'|'square'|'landscape'} [aspect] — Пропорция изображения.
 *   Если не передана — автоматически определяется при загрузке <img>.
 * @property {string} [imageSrc] — URL изображения.
 * @property {string} [meta] — Вспомогательная метаданная (дата и т.д.)
 * @property {function} [onClick] — Обработчик клика
 * @property {function} [onEdit] — Обработчик клика на редактирование
 * @property {function} [onDelete] — Обработчик клика на удаление
 */

/**
 * @param {ReferenceCardProps} props
 */
export default function ReferenceCard({
  title,
  aspect,
  imageSrc,
  meta,
  onClick,
  onEdit,
  onDelete,
}) {
  // Aspect по умолчанию — 'vertical', если не передан явно
  const explicitAspect = aspect || 'vertical';
  // resolvedAspect: явно заданный или автоопределённый
  const [resolvedAspect, setResolvedAspect] = useState(explicitAspect);

  // Автоопределение пропорции при загрузке изображения
  // Работает только если aspect не передан явно
  const handleImageLoad = (e) => {
    if (aspect !== undefined) return; // явно заданный — не переопределяем
    const img = e.currentTarget;
    setResolvedAspect(resolveAspectFromSize(img.naturalWidth, img.naturalHeight));
  };

  return (
    <div
      className={`ref-card ${ASPECT_CLASSES[resolvedAspect] || ''}`}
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
      {/* Область изображения */}
      <div className="card-image">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={title}
            onLoad={handleImageLoad}
          />
        ) : (
          <PlaceholderSVG aspect={ASPECT_PLACEHOLDERS[explicitAspect]} />
        )}

        {/* Кнопки редактирования и удаления — появляются при наведении на карточку */}
        <div style={{
          position: 'absolute',
          top: 8,
          right: 8,
          display: 'flex',
          gap: 6,
          zIndex: 5,
        }}>
          {onEdit && (
            <ActionIcon
              variant="filled"
              color="burgundy"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--ra-accent-primary-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--ra-accent-primary)';
              }}
              style={{
                opacity: 0,
                transition: 'opacity 0.2s',
                cursor: 'pointer',
              }}
              className="edit-action"
            >
              <Pencil size={14} />
            </ActionIcon>
          )}
          {onDelete && (
            <ActionIcon
              variant="filled"
              color="error"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = 1;
                e.currentTarget.style.backgroundColor = 'rgba(180, 53, 81, 0.9)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = 0;
                e.currentTarget.style.backgroundColor = '';
              }}
              style={{
                opacity: 0,
                transition: 'opacity 0.2s',
                cursor: 'pointer',
              }}
              className="delete-action"
            >
              <Trash2 size={14} />
            </ActionIcon>
          )}
        </div>
      </div>

      {/* Футер: название + метаданные */}
      <Flex
        direction="column"
        className="card-footer"
      >
        <Text
          className="card-title"
          size="sm"
          weight={600}
          c="textPrimary"
          style={{
            fontSize: '15px',
            lineHeight: '1.3',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </Text>
        {meta && (
          <Text
            className="card-meta"
            size="xs"
            c="textMuted"
            style={{
              letterSpacing: '0.04em',
            }}
          >
            {meta}
          </Text>
        )}
      </Flex>
    </div>
  );
}
