import { useMemo } from 'react';

/**
 * DevInterfacePreview — предпросмотр интерфейса с типографикой Russo One + Exo 2.
 *
 * Демонстрационный макет библиотеки. Данные статические, не сохраняются в IndexedDB.
 * Только для DEV-режима.
 *
 * CSS-стили подключены в main.jsx.
 */

/* -----------------------------------------------------------
   SVG иконки (inline)
   ----------------------------------------------------------- */

const FolderIcon = () => (
  <svg className="project-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
);

const PlusIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const SearchIcon = () => (
  <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

/* -----------------------------------------------------------
   Demo Data (static)
   ----------------------------------------------------------- */

const DEMO_PROJECTS = [
  {
    id: 1,
    name: 'Визуальные исследования',
    active: true,
    sections: [
      { id: 1, name: 'Архитектура', active: true },
      { id: 2, name: 'Пейзажи', active: false },
      { id: 3, name: 'Палитры', active: false },
    ],
  },
  {
    id: 2,
    name: 'Персонажи',
    active: false,
    sections: [
      { id: 4, name: 'Позы и жесты', active: false },
      { id: 5, name: 'Лица', active: false },
    ],
  },
  {
    id: 3,
    name: 'Атмосфера и окружение',
    active: false,
    sections: [
      { id: 6, name: 'Освещение', active: false },
    ],
  },
];

const DEMO_REFERENCES = [
  {
    id: 1,
    title: 'Заброшенные пространства',
    meta: 'PROJECT / 001 · 20.11.2026',
    aspect: 'vertical',
    note: 'Геометрия разрушающихся конструкций, игра света и тени.',
  },
  {
    id: 2,
    title: 'Свет и композиция',
    meta: 'SECTION / 04 · 19.11.2026',
    aspect: 'landscape',
    note: 'Направление света в промышленных интерьерах.',
  },
  {
    id: 3,
    title: 'Текстуры бетона',
    meta: 'PROJECT / 001 · 18.11.2026',
    aspect: 'square',
    note: 'Дефекты поверхности, следы времени.',
  },
  {
    id: 4,
    title: 'Восточноевропейская архитектура',
    meta: 'SECTION / 04 · 17.11.2026',
    aspect: 'vertical',
    note: 'Панельная застройка и её визуальный ритм.',
  },
  {
    id: 5,
    title: 'Ржавчина и патина',
    meta: 'PROJECT / 001 · 16.11.2026',
    aspect: 'landscape',
    note: 'Цветовые переходы коррозии.',
  },
  {
    id: 6,
    title: 'Оконные проёмы',
    meta: 'SECTION / 04 · 15.11.2026',
    aspect: 'square',
    note: 'Повторяющиеся геометрические паттерны.',
  },
];

export default function DevInterfacePreview() {
  const activeProject = useMemo(() => DEMO_PROJECTS.find(p => p.active), []);
  const activeSection = useMemo(() => activeProject?.sections.find(s => s.active), [activeProject]);

  return (
    <div className="ui-preview">
      {/* Sidebar */}
      <aside className="preview-sidebar">
        <div className="preview-sidebar-header">
          <div className="app-logo-row">
            <div className="logo-mark" />
            <span className="app-name">Reference Archive</span>
          </div>
          <div className="app-subtitle">Визуальный архив</div>
        </div>

        <div className="preview-sidebar-section">
          <div className="section-label">Проекты</div>
          <div className="project-list">
            {DEMO_PROJECTS.map(project => (
              <div key={project.id} className={`project-item ${project.active ? 'active' : ''}`}>
                <div className="project-header">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FolderIcon />
                    {project.name}
                  </span>
                </div>
                {project.sections.length > 0 && (
                  <div className="section-list">
                    {project.sections.map(section => (
                      <div key={section.id} className={`section-item ${section.active ? 'active' : ''}`}>
                        {section.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="preview-sidebar-footer">
          <button className="add-project-btn">
            <PlusIcon size={14} />
            Создать проект
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <div className="preview-main">
        {/* Topbar */}
        <header className="preview-topbar">
          <div className="topbar-title">Библиотека</div>
          <div className="topbar-actions">
            <button className="add-ref-btn">
              <PlusIcon size={14} />
              Добавить
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="preview-content">
          <div className="library-header">
            <div className="library-title">Визуальные исследования</div>
            <div className="library-meta">{DEMO_REFERENCES.length} референсов в этом проекте</div>
          </div>

          <div className="library-toolbar">
            <div className="search-icon-wrapper">
              <SearchIcon />
              <input
                className="search-input"
                type="text"
                placeholder="Поиск по названию..."
                readOnly
              />
            </div>
          </div>

          <div className="current-section">
            <span className="section-title">Архитектура</span>
            <span className="section-badge">SECTION / 04</span>
          </div>

          <div className="masonry-grid">
            {DEMO_REFERENCES.map(ref => (
              <div key={ref.id} className="ref-card">
                <div className={`card-image-placeholder img-${ref.aspect}`}>
                  <span style={{ opacity: 0.4 }}>{ref.aspect.toUpperCase()}</span>
                </div>
                <div className="card-footer">
                  <div className="card-title">{ref.title}</div>
                  <div className="card-meta">{ref.meta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
