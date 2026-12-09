import { Text } from '@mantine/core';

/**
 * DevTypographyPage — страница сравнительного предпросмотра типографики.
 *
 * Три варианта (A / B / C) с одинаковым контентом.
 * Только для DEV-режима.
 * Не затрагивает глобальную типографику приложения.
 *
 * CSS-стили подключены в main.jsx.
 *
 * DESIGN.md §3 — типографика
 */

export default function DevTypographyPage() {
  return (
    <div className="typo-preview">
      <div className="typo-columns">
        {/* ========================================
            Вариант A — Unbounded + IBM Plex Sans
            ======================================== */}
        <div className="typo-variant typo-a">
          <div className="typo-variant-label">Вариант A — Unbounded + IBM Plex Sans</div>

          {/* Название приложения */}
          <div className="typo-section">
            <div className="typo-section-label">Название приложения</div>
            <div className="app-title heading">Reference Archive</div>
            <div className="subtitle">Визуальный архив референсов</div>
          </div>

          <div className="typo-divider" />

          {/* Крупный заголовок */}
          <div className="typo-section">
            <div className="typo-section-label">Крупный заголовок (h1 / 32px)</div>
            <div className="heading-xl heading">Библиотека</div>
          </div>

          {/* Заголовок секции */}
          <div className="typo-section">
            <div className="typo-section-label">Заголовок секции (h2 / 24px)</div>
            <div className="heading-lg heading">Мои проекты</div>
          </div>

          {/* Название проекта */}
          <div className="typo-section">
            <div className="typo-section-label">Название проекта (h3 / 18px)</div>
            <div className="heading-md heading">Визуальные исследования</div>
          </div>

          {/* Название раздела */}
          <div className="typo-section">
            <div className="typo-section-label">Название раздела (h4 / 14px)</div>
            <div className="heading-sm heading">Архитектура</div>
          </div>

          <div className="typo-divider" />

          {/* Карточки */}
          <div className="typo-section">
            <div className="typo-section-label">Карточки референсов</div>
            <div className="typo-card-row">
              <div className="typo-card">
                <div className="typo-card-preview typo-card-preview-1">
                  <Text size="xs" c="textMuted">IMG 3:4</Text>
                </div>
                <div className="card-title">Заброшенные пространства</div>
                <div className="meta" style={{ marginTop: 4 }}>PROJECT / 001</div>
              </div>
              <div className="typo-card">
                <div className="typo-card-preview typo-card-preview-2">
                  <Text size="xs" c="textMuted">IMG 4:3</Text>
                </div>
                <div className="card-title">Свет и композиция</div>
                <div className="meta" style={{ marginTop: 4 }}>SECTION / 04</div>
              </div>
            </div>
          </div>

          <div className="typo-divider" />

          {/* Технические подписи */}
          <div className="typo-section">
            <div className="typo-section-label">Технические подписи</div>
            <div className="meta">PROJECT / 001</div>
            <div className="meta" style={{ marginTop: 4 }}>SECTION / 04</div>
            <div className="meta" style={{ marginTop: 4 }}>20.11.2026</div>
          </div>

          <div className="typo-divider" />

          {/* Элементы интерфейса */}
          <div className="typo-section">
            <div className="typo-section-label">Элементы интерфейса</div>
            <div className="typo-element-row">
              <div className="typo-btn">Добавить референс</div>
              <div className="typo-input">Поиск по названию...</div>
            </div>
          </div>

          {/* Цветовая палитра */}
          <div className="typo-section">
            <div className="typo-section-label">Цветовая палитра</div>
            <div className="typo-palette">
              <div className="typo-swatch" style={{ backgroundColor: '#641E35' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#87334D' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#D96878' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#B8D8EC' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#E2EDF5' }} />
            </div>
            <div className="color-hex" style={{ marginTop: 6 }}>
              #641E35 · #87334D · #D96878 · #B8D8EC · #E2EDF5
            </div>
          </div>

          <div className="typo-divider" />

          {/* Длинный текст заметки */}
          <div className="typo-section">
            <div className="typo-section-label">Пример заметки</div>
            <div className="note">
              Исследование заброшенных промышленных пространств. Акцент на геометрии
              разрушающихся конструкций, игре света и тени, текстуре бетона и ржавчины.
              Используется для проекта визуального исследования архитектурных форм
              постиндустриальной эпохи.
            </div>
          </div>

          {/* Длинное название */}
          <div className="typo-section">
            <div className="typo-section-label">Длинное название</div>
            <div className="heading-sm heading">
              Хронология упадка: промышленная архитектура восточной Европы
            </div>
          </div>
        </div>

        {/* ========================================
            Вариант B — Russo One + Exo 2
            ======================================== */}
        <div className="typo-variant typo-b">
          <div className="typo-variant-label">Вариант B — Russo One + Exo 2</div>

          {/* Название приложения */}
          <div className="typo-section">
            <div className="typo-section-label">Название приложения</div>
            <div className="app-title heading">Reference Archive</div>
            <div className="subtitle">Визуальный архив референсов</div>
          </div>

          <div className="typo-divider" />

          {/* Крупный заголовок */}
          <div className="typo-section">
            <div className="typo-section-label">Крупный заголовок (h1 / 36px)</div>
            <div className="heading-xl heading">Библиотека</div>
          </div>

          {/* Заголовок секции */}
          <div className="typo-section">
            <div className="typo-section-label">Заголовок секции (h2 / 26px)</div>
            <div className="heading-lg heading">Мои проекты</div>
          </div>

          {/* Название проекта */}
          <div className="typo-section">
            <div className="typo-section-label">Название проекта (h3 / 20px)</div>
            <div className="heading-md heading">Визуальные исследования</div>
          </div>

          {/* Название раздела */}
          <div className="typo-section">
            <div className="typo-section-label">Название раздела (h4 / 15px)</div>
            <div className="heading-sm heading">Архитектура</div>
          </div>

          <div className="typo-divider" />

          {/* Карточки */}
          <div className="typo-section">
            <div className="typo-section-label">Карточки референсов</div>
            <div className="typo-card-row">
              <div className="typo-card">
                <div className="typo-card-preview typo-card-preview-1">
                  <Text size="xs" c="textMuted">IMG 3:4</Text>
                </div>
                <div className="card-title">Заброшенные пространства</div>
                <div className="meta" style={{ marginTop: 4 }}>PROJECT / 001</div>
              </div>
              <div className="typo-card">
                <div className="typo-card-preview typo-card-preview-2">
                  <Text size="xs" c="textMuted">IMG 4:3</Text>
                </div>
                <div className="card-title">Свет и композиция</div>
                <div className="meta" style={{ marginTop: 4 }}>SECTION / 04</div>
              </div>
            </div>
          </div>

          <div className="typo-divider" />

          {/* Технические подписи */}
          <div className="typo-section">
            <div className="typo-section-label">Технические подписи</div>
            <div className="meta">PROJECT / 001</div>
            <div className="meta" style={{ marginTop: 4 }}>SECTION / 04</div>
            <div className="meta" style={{ marginTop: 4 }}>20.11.2026</div>
          </div>

          <div className="typo-divider" />

          {/* Элементы интерфейса */}
          <div className="typo-section">
            <div className="typo-section-label">Элементы интерфейса</div>
            <div className="typo-element-row">
              <div className="typo-btn">Добавить референс</div>
              <div className="typo-input">Поиск по названию...</div>
            </div>
          </div>

          {/* Цветовая палитра */}
          <div className="typo-section">
            <div className="typo-section-label">Цветовая палитра</div>
            <div className="typo-palette">
              <div className="typo-swatch" style={{ backgroundColor: '#641E35' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#87334D' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#D96878' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#B8D8EC' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#E2EDF5' }} />
            </div>
            <div className="color-hex" style={{ marginTop: 6 }}>
              #641E35 · #87334D · #D96878 · #B8D8EC · #E2EDF5
            </div>
          </div>

          <div className="typo-divider" />

          {/* Длинный текст заметки */}
          <div className="typo-section">
            <div className="typo-section-label">Пример заметки</div>
            <div className="note">
              Исследование заброшенных промышленных пространств. Акцент на геометрии
              разрушающихся конструкций, игре света и тени, текстуре бетона и ржавчины.
              Используется для проекта визуального исследования архитектурных форм
              постиндустриальной эпохи.
            </div>
          </div>

          {/* Длинное название */}
          <div className="typo-section">
            <div className="typo-section-label">Длинное название</div>
            <div className="heading-sm heading">
              Хронология упадка: промышленная архитектура восточной европы
            </div>
          </div>
        </div>

        {/* ========================================
            Вариант C — Unbounded + IBM Plex Sans (alt)
            ======================================== */}
        <div className="typo-variant typo-c">
          <div className="typo-variant-label">Вариант C — Unbounded + IBM Plex Sans (alt)</div>

          {/* Название приложения */}
          <div className="typo-section">
            <div className="typo-section-label">Название приложения</div>
            <div className="app-title heading">Reference Archive</div>
            <div className="subtitle">Визуальный архив референсов</div>
          </div>

          <div className="typo-divider" />

          {/* Крупный заголовок */}
          <div className="typo-section">
            <div className="typo-section-label">Крупный заголовок (h1 / 38px)</div>
            <div className="heading-xl heading">Библиотека</div>
          </div>

          {/* Заголовок секции */}
          <div className="typo-section">
            <div className="typo-section-label">Заголовок секции (h2 / 28px)</div>
            <div className="heading-lg heading">Мои проекты</div>
          </div>

          {/* Название проекта */}
          <div className="typo-section">
            <div className="typo-section-label">Название проекта (h3 / 22px)</div>
            <div className="heading-md heading">Визуальные исследования</div>
          </div>

          {/* Название раздела */}
          <div className="typo-section">
            <div className="typo-section-label">Название раздела (h4 / 16px)</div>
            <div className="heading-sm heading">Архитектура</div>
          </div>

          <div className="typo-divider" />

          {/* Карточки */}
          <div className="typo-section">
            <div className="typo-section-label">Карточки референсов</div>
            <div className="typo-card-row">
              <div className="typo-card">
                <div className="typo-card-preview typo-card-preview-1">
                  <Text size="xs" c="textMuted">IMG 3:4</Text>
                </div>
                <div className="card-title">Заброшенные пространства</div>
                <div className="meta" style={{ marginTop: 4 }}>PROJECT / 001</div>
              </div>
              <div className="typo-card">
                <div className="typo-card-preview typo-card-preview-2">
                  <Text size="xs" c="textMuted">IMG 4:3</Text>
                </div>
                <div className="card-title">Свет и композиция</div>
                <div className="meta" style={{ marginTop: 4 }}>SECTION / 04</div>
              </div>
            </div>
          </div>

          <div className="typo-divider" />

          {/* Технические подписи */}
          <div className="typo-section">
            <div className="typo-section-label">Технические подписи</div>
            <div className="meta">PROJECT / 001</div>
            <div className="meta" style={{ marginTop: 4 }}>SECTION / 04</div>
            <div className="meta" style={{ marginTop: 4 }}>20.11.2026</div>
          </div>

          <div className="typo-divider" />

          {/* Элементы интерфейса */}
          <div className="typo-section">
            <div className="typo-section-label">Элементы интерфейса</div>
            <div className="typo-element-row">
              <div className="typo-btn">Добавить референс</div>
              <div className="typo-input">Поиск по названию...</div>
            </div>
          </div>

          {/* Цветовая палитра */}
          <div className="typo-section">
            <div className="typo-section-label">Цветовая палитра</div>
            <div className="typo-palette">
              <div className="typo-swatch" style={{ backgroundColor: '#641E35' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#87334D' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#D96878' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#B8D8EC' }} />
              <div className="typo-swatch" style={{ backgroundColor: '#E2EDF5' }} />
            </div>
            <div className="color-hex" style={{ marginTop: 6 }}>
              #641E35 · #87334D · #D96878 · #B8D8EC · #E2EDF5
            </div>
          </div>

          <div className="typo-divider" />

          {/* Длинный текст заметки */}
          <div className="typo-section">
            <div className="typo-section-label">Пример заметки</div>
            <div className="note">
              Исследование заброшенных промышленных пространств. Акцент на геометрии
              разрушающихся конструкций, игре света и тени, текстуре бетона и ржавчины.
              Используется для проекта визуального исследования архитектурных форм
              постиндустриальной эпохи.
            </div>
          </div>

          {/* Длинное название */}
          <div className="typo-section">
            <div className="typo-section-label">Длинное название</div>
            <div className="heading-sm heading">
              Хронология упадка: промышленная архитектура восточной европы
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
