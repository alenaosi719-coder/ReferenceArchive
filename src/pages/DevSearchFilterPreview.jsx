import { useState, useMemo } from 'react';
import { Flex, Text, TextInput, Select } from '@mantine/core';
import { Search } from 'lucide-react';
import ReferenceCard from '../components/references/ReferenceCard';

/**
 * DevSearchFilterPreview — dev-страница для проверки поиска и фильтрации.
 *
 * Тестовые данные определены как константа TEST_REFERENCES и НЕ записываются
 * в IndexedDB. Страница доступна только в DEV-режиме.
 *
 * Проверяет:
 * - Поиск по названию (case-insensitive substring)
 * - Фильтрация по разделу
 * - Совместная работа поиска и фильтра
 * - Сортировка по дате (newest first)
 * - Счётчик отображаемых карточек
 * - Все три пустых состояния
 * - Сброс выбранного раздела при переключении проекта
 *
 * CSS-стили подключены в ReferenceCards.css.
 */

/* -----------------------------------------------------------
   Тестовые данные (только для dev-превью)
   ----------------------------------------------------------- */

const PROJECTS = [
  { id: 'proj-1', name: 'Визуальные исследования' },
  { id: 'proj-2', name: 'Персонажи' },
];

const SECTIONS = [
  { id: 'sec-1', projectId: 'proj-1', name: 'Архитектура' },
  { id: 'sec-2', projectId: 'proj-1', name: 'Пейзажи' },
  { id: 'sec-3', projectId: 'proj-1', name: 'Палитры' },
  { id: 'sec-4', projectId: 'proj-2', name: 'Позы и жесты' },
  { id: 'sec-5', projectId: 'proj-2', name: 'Лица' },
];

const TEST_REFERENCES = [
  // --- proj-1 / sec-1 (Архитектура) ---
  {
    id: 'ref-1',
    title: 'Заброшенные пространства',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'vertical',
    createdAt: '2026-11-20T10:00:00Z',
  },
  {
    id: 'ref-2',
    title: 'Свет и композиция',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'landscape',
    createdAt: '2026-11-19T14:30:00Z',
  },
  {
    id: 'ref-3',
    title: 'Текстуры бетона',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'square',
    createdAt: '2026-11-18T09:15:00Z',
  },
  {
    id: 'ref-4',
    title: 'Восточноевропейская архитектура',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'vertical',
    createdAt: '2026-11-17T16:45:00Z',
  },
  {
    id: 'ref-5',
    title: 'Световое освещение',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'landscape',
    createdAt: '2026-11-16T11:00:00Z',
  },
  {
    id: 'ref-6',
    title: 'Оконные проёмы',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'square',
    createdAt: '2026-11-15T08:30:00Z',
  },
  {
    id: 'ref-7',
    title: 'Геометрия фасадов',
    projectId: 'proj-1',
    sectionId: 'sec-1',
    aspect: 'vertical',
    createdAt: '2026-11-14T13:20:00Z',
  },
  // --- proj-1 / sec-2 (Пейзажи) ---
  {
    id: 'ref-8',
    title: 'Горизонты и линии',
    projectId: 'proj-1',
    sectionId: 'sec-2',
    aspect: 'landscape',
    createdAt: '2026-11-13T10:00:00Z',
  },
  {
    id: 'ref-9',
    title: 'Игры отражений',
    projectId: 'proj-1',
    sectionId: 'sec-2',
    aspect: 'square',
    createdAt: '2026-11-12T15:00:00Z',
  },
  {
    id: 'ref-10',
    title: 'Закатные тона',
    projectId: 'proj-1',
    sectionId: 'sec-2',
    aspect: 'landscape',
    createdAt: '2026-11-11T17:30:00Z',
  },
  // --- proj-1 / sec-3 (Палитры) ---
  {
    id: 'ref-11',
    title: 'Коричневые оттенки',
    projectId: 'proj-1',
    sectionId: 'sec-3',
    aspect: 'square',
    createdAt: '2026-11-10T12:00:00Z',
  },
  {
    id: 'ref-12',
    title: 'Монохром и тень',
    projectId: 'proj-1',
    sectionId: 'sec-3',
    aspect: 'vertical',
    createdAt: '2026-11-09T09:00:00Z',
  },
  // --- proj-2 / sec-4 (Позы и жесты) ---
  {
    id: 'ref-13',
    title: 'Динамичная поза',
    projectId: 'proj-2',
    sectionId: 'sec-4',
    aspect: 'vertical',
    createdAt: '2026-11-08T14:00:00Z',
  },
  {
    id: 'ref-14',
    title: 'Жесты рук',
    projectId: 'proj-2',
    sectionId: 'sec-4',
    aspect: 'square',
    createdAt: '2026-11-07T11:00:00Z',
  },
  {
    id: 'ref-15',
    title: 'Освоение перспективы',
    projectId: 'proj-2',
    sectionId: 'sec-4',
    aspect: 'landscape',
    createdAt: '2026-11-06T16:00:00Z',
  },
  // --- proj-2 / sec-5 (Лица) ---
  {
    id: 'ref-16',
    title: 'Эмоции лица',
    projectId: 'proj-2',
    sectionId: 'sec-5',
    aspect: 'vertical',
    createdAt: '2026-11-05T10:00:00Z',
  },
  {
    id: 'ref-17',
    title: 'Портретные ракурсы',
    projectId: 'proj-2',
    sectionId: 'sec-5',
    aspect: 'square',
    createdAt: '2026-11-04T08:00:00Z',
  },
  {
    id: 'ref-18',
    title: 'Освещение в портрете',
    projectId: 'proj-2',
    sectionId: 'sec-5',
    aspect: 'vertical',
    createdAt: '2026-11-03T13:00:00Z',
  },
];

/* -----------------------------------------------------------
   Компонент
   ----------------------------------------------------------- */

export default function DevSearchFilterPreview() {
  const [selectedProjectId, setSelectedProjectId] = useState('proj-1');
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Сброс раздела при переключении проекта
  const handleProjectChange = (value) => {
    setSelectedProjectId(value);
    setSelectedSectionId(null);
  };

  // Секции текущего проекта
  const currentSections = useMemo(
    () => SECTIONS.filter((s) => s.projectId === selectedProjectId),
    [selectedProjectId]
  );

  // Все референсы текущего проекта
  const projectReferences = useMemo(
    () => TEST_REFERENCES.filter((r) => r.projectId === selectedProjectId),
    [selectedProjectId]
  );

  // Фильтрация и сортировка
  const filteredList = useMemo(() => {
    let list = [...projectReferences];

    // Фильтр по разделу
    if (selectedSectionId) {
      list = list.filter((r) => r.sectionId === selectedSectionId);
    }

    // Поиск по названию (case-insensitive)
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      list = list.filter((r) => r.title.toLowerCase().includes(query));
    }

    // Сортировка: newest first
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return list;
  }, [projectReferences, selectedSectionId, searchQuery]);

  // Определение пустого состояния (приоритет по запросу)
  const emptyState = useMemo(() => {
    // 1. Поиск не дал результатов
    if (searchQuery.trim() && filteredList.length === 0) {
      return 'notFound';
    }

    // 2. Поиск пустой, раздел выбран и в нём пусто
    if (!searchQuery.trim() && selectedSectionId && filteredList.length === 0) {
      return 'sectionEmpty';
    }

    // 3. Поиск пустой, раздел не выбран и в проекте пусто
    if (!searchQuery.trim() && !selectedSectionId && filteredList.length === 0) {
      return 'projectEmpty';
    }

    return null;
  }, [searchQuery, selectedSectionId, filteredList]);

  // Названия для пустых состояний
  const emptyStateText = useMemo(() => {
    switch (emptyState) {
      case 'notFound':
        return {
          title: 'Ничего не найдено',
          subtitle: 'Попробуй изменить поисковый запрос',
        };
      case 'sectionEmpty':
        return {
          title: 'В этом разделе пока нет референсов',
          subtitle: null,
        };
      case 'projectEmpty':
        return {
          title: 'Здесь пока нет референсов',
          subtitle: null,
        };
      default:
        return null;
    }
  }, [emptyState]);

  // Название выбранного раздела
  const selectedSectionName = useMemo(() => {
    if (!selectedSectionId) return null;
    const section = SECTIONS.find((s) => s.id === selectedSectionId);
    return section ? section.name : null;
  }, [selectedSectionId]);

  // Название текущего проекта
  const currentProject = PROJECTS.find((p) => p.id === selectedProjectId);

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
      {/* Заголовок страницы dev-превью */}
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
          Поиск и фильтрация
        </Text>
        <Text size="sm" c="textMuted">
          Тестовые данные · Только для DEV-режима
        </Text>
      </div>

      {/* Переключатель проектов */}
      <div style={{ marginBottom: '24px' }}>
        <Select
          label="Проект"
          value={selectedProjectId}
          onChange={handleProjectChange}
          data={PROJECTS.map((p) => ({ value: p.id, label: p.name }))}
          style={{ maxWidth: 320 }}
          allowDeselect={false}
        />
      </div>

      {/* Заголовок библиотеки */}
      <div className="library-header">
        <Text
          className="library-project-title"
          c="textPrimary"
        >
          {currentProject?.name}
        </Text>
        <Text
          className="library-meta"
          c="textSecondary"
        >
          {selectedSectionName
            ? `Раздел: ${selectedSectionName} · ${filteredList.length} референсов`
            : `${filteredList.length} референсов`}
        </Text>
      </div>

      {/* Toolbar: поиск + фильтр по разделам */}
      <div className="library-toolbar">
        <div className="library-search-wrapper">
          <Search className="library-search-icon" size={16} />
          <TextInput
            placeholder="Поиск по названию…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="library-search-input"
          />
        </div>

        <Select
          allowDeselect
          placeholder="Все разделы"
          value={selectedSectionId}
          onChange={setSelectedSectionId}
          data={currentSections.map((s) => ({ value: s.id, label: s.name }))}
          clearable
          style={{ flexShrink: 0 }}
        />
      </div>

      {/* Пустое состояние */}
      {emptyStateText && (
        <div className="empty-state">
          <Text className="empty-state-title" c="textPrimary">
            {emptyStateText.title}
          </Text>
          {emptyStateText.subtitle && (
            <Text className="empty-state-subtitle" c="textMuted">
              {emptyStateText.subtitle}
            </Text>
          )}
        </div>
      )}

      {/* Masonry-сетка карточек */}
      {!emptyStateText && (
        <div className="masonry-grid">
          {filteredList.map((ref) => (
            <ReferenceCard
              key={ref.id}
              title={ref.title}
              aspect={ref.aspect}
              meta={new Date(ref.createdAt).toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
