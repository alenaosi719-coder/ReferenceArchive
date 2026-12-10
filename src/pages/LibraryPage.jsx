import { useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { Flex, Text, Loader, Button, Tooltip } from '@mantine/core';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../app/AuthProvider';
import LibraryContext from '../app/libraryContext';
import ReferenceCard from '../components/references/ReferenceCard';
import ReferenceCreateModal from '../components/references/ReferenceCreateModal';
import ReferenceEditModal from '../components/references/ReferenceEditModal';
import DeleteConfirmModal from '../components/references/DeleteConfirmModal';
import SectionCard from '../components/sections/SectionCard';
import RenameSectionModal from '../components/sections/RenameSectionModal';
import CreateSectionModal from '../components/sections/CreateSectionModal';
import ProjectCard from '../components/projects/ProjectCard';
import useSectionPreviews from '../hooks/useSectionPreviews';
import SectionService from '../services/sectionService';
import ReferenceService from '../services/referenceService';
import { Notifications } from '@mantine/notifications';
import { Plus, Search, ArrowLeft, Trash2, FolderPlus } from 'lucide-react';

/**
 * LibraryPage — центральная рабочая область (библиотека референсов).
 *
 * Получает данные из LibraryContext (через AppLayout).
 * - projectId и sectionId из URL
 * - references, loading, error, refresh из useReferences
 * - projectName и sectionName из AppLayout
 * - projects, projectsLoading, onOpenCreateProject, handleCreateProject — из LibraryContext
 *
 * Состояния центральной области:
 * - Нет проектов (sectionId=false, projectId=false, projects=[] )
 *   → Заголовок + описание + кнопка «Создать проект»
 * - Есть проекты, ни один не выбран
 *   → Заголовок «Мои проекты» + сетка ProjectCard
 * - Выбран проект (projectId есть, sectionId=false)
 *   → Обзор разделов проекта (существующее поведение)
 * - Выбран раздел (sectionId есть)
 *   → Masonry-сетка карточек референсов (существующее поведение)
 * - loading → Loader по центру
 * - error   → сообщение об ошибке + кнопка «Повторить»
 *
 * FAB-кнопка добавления референса — position: fixed, правый нижний угол
 * рабочей области. Не перекрывает контент благодаря padding-bottom контейнера.
 *
 * ARCHITECTURE.md §13 — pages
 * DESIGN.md §6.2 — центральная рабочая область
 * DESIGN.md §7 — карточки и masonry-сетка
 */

export default function LibraryPage() {
  const {
    projectId,
    sectionId,
    references,
    loading,
    error,
    refresh,
    projectName,
    sectionName,
    sections,
    sectionsLoading,
    sectionsError,
    sectionsRefresh,
  } = useContext(LibraryContext);

  const navigate = useNavigate();
  const { userId } = useAuth();

  // ------------------------------------------------------------------
  // Данные проектов из LibraryContext (загружены в AppLayout)
  // ------------------------------------------------------------------

  const {
    projects,
    projectsLoading,
    onOpenCreateProject,
    handleCreateProject,
    handleRenameProject,
    handleDeleteProject,
  } = useContext(LibraryContext);

  // ------------------------------------------------------------------
  // Обработчик навигации для ProjectCard
  // ------------------------------------------------------------------

  const handleProjectNavigate = useCallback(
    (projectId) => {
      navigate(`/projects/${projectId}`);
    },
    [navigate],
  );

  // ------------------------------------------------------------------
  // Состояние модального окна создания референса
  // ------------------------------------------------------------------

  const [createOpened, setCreateOpened] = useState(false);

  // Данные превью разделов (только на экране обзора)
  const {
    sectionsWithPreviews,
    loading: sectionsPreviewLoading,
    refresh: refreshPreviews,
    initialized,
  } = useSectionPreviews(sections, projectId, userId, !sectionId);

  // Счётчик референсов
  const count = references.length;

  // Доступность создания: нужны проект, раздел и пользователь
  const canCreate = !!(projectId && sectionId && userId);

  // ------------------------------------------------------------------
  // Состояние редактирования референса
  // ------------------------------------------------------------------

  const [editingRef, setEditingRef] = useState(null);

  const handleEditClick = (ref) => {
    setEditingRef(ref);
  };

  // ------------------------------------------------------------------
  // Состояние удаления референса
  // ------------------------------------------------------------------

  const [deletingRef, setDeletingRef] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteClick = (ref) => {
    setDeletingRef(ref);
  };

  // ------------------------------------------------------------------
  // Состояние переименования раздела
  // ------------------------------------------------------------------

  const [renamingSection, setRenamingSection] = useState(null);
  const [renameLoading, setRenameLoading] = useState(false);

  const handleRenameSection = useCallback((section) => {
    setRenamingSection(section);
    setRenameLoading(false);
  }, []);

  const handleRenameSectionSave = useCallback(
    async (newName) => {
      if (!renamingSection || !userId) return;

      setRenameLoading(true);
      try {
        await SectionService.updateSection(renamingSection.id, { name: newName }, userId);

        // Обновляем sections в контексте через refresh
        sectionsRefresh();

        Notifications.show({
          title: 'Успешно',
          message: 'Раздел переименован',
          color: 'success',
          autoClose: 3000,
          withCloseButton: true,
        });
      } catch (e) {
        Notifications.show({
          title: 'Ошибка',
          message: e.message || 'Не удалось переименовать раздел',
          color: 'error',
          autoClose: 4000,
          withCloseButton: true,
        });
      } finally {
        setRenameLoading(false);
        setRenamingSection(null);
      }
    },
    [renamingSection, userId, sectionsRefresh],
  );

  const handleRenameSectionCancel = useCallback(() => {
    setRenamingSection(null);
    setRenameLoading(false);
  }, []);

  // ------------------------------------------------------------------
  // Состояние удаления раздела
  // ------------------------------------------------------------------

  const [deletingSection, setDeletingSection] = useState(null);
  const [deletingSectionLoading, setDeletingSectionLoading] = useState(false);

  const handleDeleteSection = useCallback((section) => {
    setDeletingSection(section);
  }, []);

  const handleDeleteSectionConfirm = useCallback(async () => {
    if (!deletingSection || !userId) return;

    setDeletingSectionLoading(true);
    try {
      await SectionService.deleteSection(deletingSection.id, userId);

      Notifications.show({
        title: 'Успешно',
        message: 'Раздел удалён',
        color: 'success',
        autoClose: 3000,
        withCloseButton: true,
      });

      // Обновляем разделы и референсы
      sectionsRefresh();
      refresh();

      // Обновляем счётчики превью
      if (!sectionId) {
        refreshPreviews();
      }

      // Если пользователь был внутри удаляемого раздела — переход на обзор
      navigate(`/projects/${projectId}`);
    } catch (e) {
      Notifications.show({
        title: 'Ошибка',
        message: e.message || 'Не удалось удалить раздел',
        color: 'error',
        autoClose: 4000,
        withCloseButton: true,
      });
    } finally {
      setDeletingSectionLoading(false);
      setDeletingSection(null);
    }
  }, [deletingSection, userId, sectionsRefresh, refresh, refreshPreviews, sectionId, navigate, projectId]);

  const handleDeleteSectionCancel = useCallback(() => {
    setDeletingSection(null);
    setDeletingSectionLoading(false);
  }, []);

  // ------------------------------------------------------------------
  // Состояние создания раздела
  // ------------------------------------------------------------------

  const [createSectionOpened, setCreateSectionOpened] = useState(false);

  const handleCreateSection = useCallback(
    async (projectId, sectionName) => {
      const result = await SectionService.createSection(projectId, sectionName, userId);
      // Обновляем список разделов
      sectionsRefresh();
      return result;
    },
    [userId, sectionsRefresh],
  );

  const handleCreateSectionOpen = useCallback(() => {
    setCreateSectionOpened(true);
  }, []);

  const handleCreateSectionClose = useCallback(() => {
    setCreateSectionOpened(false);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deletingRef || !userId) return;

    setDeleting(true);
    try {
      await ReferenceService.deleteReference(deletingRef.id, userId);

      Notifications.show({
        title: 'Успешно',
        message: 'Референс удалён',
        color: 'success',
        autoClose: 3000,
        withCloseButton: true,
      });

      // Обновляем список референсов
      refresh();

      // Обновляем счётчики превью на экране обзора разделов
      if (!sectionId) {
        refreshPreviews();
      }
    } catch (e) {
      Notifications.show({
        title: 'Ошибка',
        message: e.message || 'Не удалось удалить референс',
        color: 'error',
        autoClose: 4000,
        withCloseButton: true,
      });
    } finally {
      setDeleting(false);
      setDeletingRef(null);
    }
  }, [deletingRef, userId, refresh, refreshPreviews, sectionId]);

  const handleDeleteCancel = useCallback(() => {
    setDeletingRef(null);
  }, []);

  // ------------------------------------------------------------------
  // Навигация «К разделам»
  // ------------------------------------------------------------------

  const handleBackToSections = useCallback(() => {
    navigate(`/projects/${projectId}`);
  }, [navigate, projectId]);

  // ------------------------------------------------------------------
  // Состояние поиска по названию
  // ------------------------------------------------------------------

  const [searchQuery, setSearchQuery] = useState('');

  // Восстановление поискового запроса из sessionStorage при монтировании
  useEffect(() => {
    const saved = sessionStorage.getItem('library-search-query');
    if (saved && sectionId) {
      setSearchQuery(saved);
    }
  }, [sectionId]);

  // Сохранение поискового запроса в sessionStorage при изменении
  useEffect(() => {
    if (sectionId) {
      sessionStorage.setItem('library-search-query', searchQuery);
    }
  }, [searchQuery, sectionId]);

  // ------------------------------------------------------------------
  // Отфильтрованный по поиску список референсов
  // ------------------------------------------------------------------

  const filteredReferences = useMemo(() => {
    if (!searchQuery.trim()) return references;
    const query = searchQuery.trim().toLowerCase();
    return references.filter((ref) =>
      (ref.title || '').toLowerCase().includes(query),
    );
  }, [references, searchQuery]);

  // ------------------------------------------------------------------
  // Обработчик клика по карточке (заглушка для этапа 9)
  // ------------------------------------------------------------------

  const handleCardClick = (referenceId) => {
    // Переход на страницу просмотра — этап 9
    navigate(`/projects/${projectId}/references/${referenceId}`);
  };

  // ------------------------------------------------------------------
  // Рендер
  // ------------------------------------------------------------------

  return (
    <Flex
      direction="column"
      style={{
        height: '100%',
        padding: '32px 32px 80px 32px',
        backgroundColor: 'var(--ra-bg-main)',
      }}
    >
      {/* ========== СОСТОЯНИЕ 1: Нет проектов (ничего не выбрано) ========== */}
      {!sectionId && !projectId && projects.length === 0 && !projectsLoading && (
        <div className="empty-state" style={{ flex: 1 }}>
          <Text className="empty-state-title" c="textPrimary">
            У вас пока нет проектов
          </Text>
          <Text className="empty-state-subtitle" c="textMuted">
            Создайте первый проект, чтобы начать собирать и организовывать референсы
          </Text>
          <Button
            leftSection={<FolderPlus size={18} />}
            size="lg"
            color="burgundy"
            onClick={onOpenCreateProject}
            style={{ marginTop: '24px', borderRadius: '8px' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#641E35';
              e.currentTarget.style.borderColor = '#641E35';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '';
              e.currentTarget.style.borderColor = '';
            }}
          >
            Создать проект
          </Button>
        </div>
      )}

      {/* ========== СОСТОЯНИЕ 2: Есть проекты, но ни один не выбран ========== */}
      {!sectionId && !projectId && projects.length > 0 && !projectsLoading && (
        <>
          <div className="library-header">
            <Text className="library-project-title" c="textPrimary">
              Мои проекты
            </Text>
          </div>
          <Button
            leftSection={<FolderPlus size={16} />}
            size="sm"
            color="burgundy"
            onClick={onOpenCreateProject}
            style={{
              marginBottom: '24px',
              borderRadius: '8px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#641E35';
              e.currentTarget.style.borderColor = '#641E35';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '';
              e.currentTarget.style.borderColor = '';
            }}
          >
            Создать проект
          </Button>
          <div className="project-cards-grid">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onNavigate={handleProjectNavigate}
                onRename={handleRenameProject}
                onDelete={handleDeleteProject}
              />
            ))}
          </div>
        </>
      )}

      {/* ========== СОСТОЯНИЕ 3: Выбран проект — экран обзора разделов ========== */}
      {/* Экран обзора разделов: sectionId отсутствует, но projectId есть */}
      {!sectionId && !!projectId && (
        <>
          {/* Заголовок: название проекта + кнопка "Добавить раздел" */}
          <div className="library-header">
            <Text className="library-project-title" c="textPrimary">
              {projectName || 'Проект'}
            </Text>
            <Button
              leftSection={<FolderPlus size={16} />}
              size="sm"
              onClick={handleCreateSectionOpen}
              style={{
                backgroundColor: 'transparent',
                color: '#F2EEF2',
                borderColor: 'transparent',
                marginTop: '4px',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#641E35';
                e.currentTarget.style.borderColor = '#641E35';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.borderColor = 'transparent';
              }}
            >
              Добавить раздел
            </Button>
          </div>

          {/* 1. sectionsLoading — Loader загрузки списка разделов */}
          {sectionsLoading && (
            <Flex
              direction="column"
              align="center"
              justify="center"
              style={{ flex: 1, gap: '16px' }}
            >
              <Loader size="md" />
              <Text c="textMuted" size="sm">
                Загрузка разделов…
              </Text>
            </Flex>
          )}

          {/* 2. sectionsError — ошибка загрузки списка разделов */}
          {!sectionsLoading && sectionsError && (
            <Flex
              direction="column"
              align="center"
              justify="center"
              style={{ flex: 1, gap: '16px' }}
            >
              <Text className="empty-state-title" c="error">
                {sectionsError}
              </Text>
              <Text className="empty-state-subtitle" c="textMuted">
                Проверьте соединение и попробуйте снова
              </Text>
              <Flex gap="sm">
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    sectionsRefresh();
                  }}
                  style={{
                    color: 'var(--ra-accent-secondary)',
                    fontSize: '13px',
                    textDecoration: 'none',
                  }}
                >
                  Повторить
                </a>
              </Flex>
            </Flex>
          )}

          {/* 3. sectionsEmpty — секций нет вообще */}
          {!sectionsLoading && !sectionsError && (!sections || sections.length === 0) && (
            <div className="empty-state">
              <Text className="empty-state-title" c="textPrimary">
                Здесь пока нет разделов
              </Text>
              <Text className="empty-state-subtitle" c="textMuted">
                Создайте раздел при создании проекта
              </Text>
            </div>
          )}

          {/* 4. sectionsPreviewLoading — Loader превью */}
          {!sectionsLoading &&
            !sectionsError &&
            sections &&
            sections.length > 0 &&
            sectionsPreviewLoading && (
              <Flex
                direction="column"
                align="center"
                justify="center"
                style={{ flex: 1, gap: '16px' }}
              >
                <Loader size="md" />
                <Text c="textMuted" size="sm">
                  Загрузка превью разделов…
                </Text>
              </Flex>
            )}

          {/* 5. sectionsWithPreviewsEmpty — секции есть, но референсов нет */}
          {!sectionsLoading &&
            !sectionsError &&
            sections &&
            sections.length > 0 &&
            !sectionsPreviewLoading &&
            initialized &&
            sectionsWithPreviews.length === 0 && (
              <div className="empty-state">
                <Text className="empty-state-title" c="textPrimary">
                  В разделах пока нет референсов
                </Text>
                <Text className="empty-state-subtitle" c="textMuted">
                  Добавьте первое изображение
                </Text>
              </div>
            )}

          {/* 6. Сетка карточек разделов */}
          {!sectionsLoading &&
            !sectionsError &&
            sections &&
            sections.length > 0 &&
            !sectionsPreviewLoading &&
            initialized &&
            sectionsWithPreviews.length > 0 && (
              <div className="section-cards-grid">
                {sectionsWithPreviews.map(
                  ({ section, previews, previewError, count }) => (
                    <SectionCard
                      key={section.id}
                      section={section}
                      previews={previews}
                      previewError={previewError}
                      count={count}
                      onClick={() =>
                        navigate(
                          `/projects/${projectId}?section=${section.id}`,
                        )
                      }
                      onRename={handleRenameSection}
                      onDelete={handleDeleteSection}
                    />
                  ),
                )}
              </div>
            )}
        </>
      )}

      {/* ========== ЭКРАН БИБЛИОТЕКИ (sectionId есть) ========== */}
      {sectionId && (
        <>
          {/* Кнопка «К разделам» */}
          <div style={{ marginBottom: 16 }}>
            <Button
              leftSection={<ArrowLeft size={14} />}
              size="sm"
              onClick={handleBackToSections}
              style={{
                backgroundColor: 'transparent',
                color: '#F2EEF2',
                borderColor: 'transparent',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#641E35';
                e.currentTarget.style.borderColor = '#641E35';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.borderColor = 'transparent';
              }}
            >
              К разделам
            </Button>
          </div>

          {/* Заголовок: название раздела */}
          <div className="library-header" style={{ marginBottom: 4 }}>
            {sectionName ? (
              <Text
                className="library-project-title"
                c="textPrimary"
                style={{
                  fontSize: '32px',
                  lineHeight: '1.2',
                  marginBottom: 6,
                }}
              >
                {sectionName}
              </Text>
            ) : null}

            {/* Название проекта */}
            {projectName && (
              <Text
                className="library-project-title"
                c="textPrimary"
                style={{
                  fontSize: '20px',
                  lineHeight: '1.3',
                  marginBottom: 6,
                  opacity: 0.7,
                }}
              >
                {projectName}
              </Text>
            )}

            {/* Количество референсов */}
            <Text
              className="library-meta"
              c="textMuted"
              style={{
                fontSize: '13px',
                lineHeight: '1.4',
              }}
            >
              {count}{' '}
              {count === 1
                ? 'референс'
                : count < 5
                  ? 'референса'
                  : 'референсов'}
            </Text>
          </div>

          {/* ---------- Состояние: нет выбранного проекта ---------- */}
          {!loading && !projectId && (
            <div className="empty-state">
              <Text className="empty-state-title" c="textPrimary">
                Выберите или создайте проект
              </Text>
              <Text className="empty-state-subtitle" c="textMuted">
                Референсы отображаются в контексте выбранного проекта
              </Text>
            </div>
          )}

          {/* ---------- Состояние загрузки ---------- */}
          {loading && (
            <Flex
              direction="column"
              align="center"
              justify="center"
              style={{ flex: 1, gap: '16px' }}
            >
              <Loader size="md" />
              <Text c="textMuted" size="sm">
                Загрузка референсов…
              </Text>
            </Flex>
          )}

          {/* ---------- Состояние ошибки ---------- */}
          {!loading && error && (
            <Flex
              direction="column"
              align="center"
              justify="center"
              style={{ flex: 1, gap: '16px' }}
            >
              <Text className="empty-state-title" c="error">
                {error}
              </Text>
              <Text className="empty-state-subtitle" c="textMuted">
                Проверьте соединение и попробуйте снова
              </Text>
              <Flex gap="sm">
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    refresh();
                  }}
                  style={{
                    color: 'var(--ra-accent-secondary)',
                    fontSize: '13px',
                    textDecoration: 'none',
                  }}
                >
                  Повторить
                </a>
              </Flex>
            </Flex>
          )}

          {/* ---------- Панель поиска ---------- */}
          {!loading && !error && projectId && (
            <div className="library-toolbar">
              <div className="library-search-wrapper">
                <Search className="library-search-icon" size={16} />
                <input
                  type="text"
                  className="library-search-input"
                  placeholder="Поиск по названию…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* ---------- Пустая библиотека ---------- */}
          {!loading && !error && projectId && references.length === 0 && (
            <div className="empty-state">
              <Text className="empty-state-title" c="textPrimary">
                Здесь пока нет референсов
              </Text>
              <Text className="empty-state-subtitle" c="textMuted">
                Добавьте первое изображение, чтобы начать
              </Text>
            </div>
          )}

          {/* ---------- Поиск ничего не нашёл ---------- */}
          {!loading && !error && projectId && references.length > 0 && filteredReferences.length === 0 && (
            <div className="empty-state">
              <Text className="empty-state-title" c="textPrimary">
                Ничего не найдено
              </Text>
              <Text className="empty-state-subtitle" c="textMuted">
                Попробуй изменить поисковый запрос
              </Text>
            </div>
          )}

          {/* ---------- Masonry-сетка карточек ---------- */}
          {!loading && !error && projectId && filteredReferences.length > 0 && (
            <div className="masonry-grid">
              {filteredReferences.map((ref) => (
                <ReferenceCard
                  key={ref.id}
                  title={ref.title}
                  imageSrc={ref.imageSrc}
                  onClick={() => handleCardClick(ref.id)}
                  onEdit={() => handleEditClick(ref)}
                  onDelete={() => handleDeleteClick(ref)}
                />
              ))}
            </div>
          )}

          {/* Модальное окно создания референса */}
          <ReferenceCreateModal
            opened={createOpened}
            onClose={() => setCreateOpened(false)}
            projectId={projectId}
            sectionId={sectionId}
            userId={userId}
            refresh={refresh}
          />

          {/* Модальное окно редактирования референса */}
          <ReferenceEditModal
            opened={!!editingRef}
            onClose={() => setEditingRef(null)}
            reference={editingRef}
            userId={userId}
            refresh={refresh}
          />

          {/* Модальное окно подтверждения удаления */}
          <DeleteConfirmModal
            opened={!!deletingRef}
            onClose={handleDeleteCancel}
            onConfirm={handleDeleteConfirm}
            loading={deleting}
          />
        </>
      )}

      {/* Модальное окно переименования раздела */}
      <RenameSectionModal
        opened={!!renamingSection}
        onClose={handleRenameSectionCancel}
        section={renamingSection}
        onUpdate={handleRenameSectionSave}
      />

      {/* Модальное окно подтверждения удаления раздела */}
      <DeleteConfirmModal
        opened={!!deletingSection}
        onClose={handleDeleteSectionCancel}
        onConfirm={handleDeleteSectionConfirm}
        loading={deletingSectionLoading}
        title="Удалить раздел?"
        message="Все референсы внутри этого раздела будут удалены без возможности восстановления."
      />

      {/* Модальное окно создания раздела */}
      <CreateSectionModal
        opened={createSectionOpened}
        onClose={handleCreateSectionClose}
        projectId={projectId}
        onCreate={handleCreateSection}
      />

      {/* Плавающая кнопка добавления референса — ТОЛЬКО при выбранном разделе */}
      {sectionId && (
        <Tooltip
          label={canCreate ? 'Добавить референс' : 'Сначала выберите проект и раздел'}
          position="bottom"
          withArrow
          disabled={canCreate}
        >
          <Button
            className="fab"
            leftSection={<Plus size={20} />}
            size="md"
            variant="filled"
            color="burgundy"
            disabled={!canCreate}
            onClick={() => {
              if (canCreate) {
                setCreateOpened(true);
              }
            }}
            style={{
              position: 'fixed',
              left: 'calc(50vw + 130px)',
              bottom: '16px',
              transform: 'translateX(-50%)',
              zIndex: 50,
              height: '44px',
              whiteSpace: 'nowrap',
              borderRadius: '8px',
            }}
          >
            Добавить референс
          </Button>
        </Tooltip>
      )}
    </Flex>
  );
}
