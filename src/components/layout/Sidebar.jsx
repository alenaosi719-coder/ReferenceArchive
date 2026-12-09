import { useState, useCallback } from 'react';
import {
  Flex,
  Text,
  ScrollArea,
  Divider,
  ActionIcon,
  Loader,
  NavLink,
  Menu,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import useSections from '../../hooks/useSections';
import {
  Folder,
  Plus,
  MoreVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import CreateProjectModal from '../projects/CreateProjectModal';
import RenameProjectModal from '../projects/RenameProjectModal';
import DeleteConfirmModal from '../references/DeleteConfirmModal';

/**
 * Sidebar — боковая панель навигации.
 *
 * Данные (projects, loading, error, CRUD-функции) принимаются через props
 * от AppLayout. Sidebar не вызывает useProjects() самостоятельно.
 *
 * Состояния:
 * - loading → Loader
 * - error   → «Ошибка загрузки» + кнопка «Повторить»
 * - пустой список → «Нет проектов»
 * - список  → NavLink с иконками Folder/FolderOpen
 *
 * expandedIds — локальное состояние для визуального раскрытия проектов.
 *
 * ARCHITECTURE.md §13 — components/layout/Sidebar
 * DESIGN.md §6.1 — левая боковая панель
 */

const SIDEBAR_WIDTH = 260;

export default function Sidebar({
  projects,
  projectsLoading,
  projectsError,
  onRefresh,
  onCreate,
  onUpdateName,
  onRemove,
}) {
  const { userId } = useAuth();
  const navigate = useNavigate();
  const { projectId: selectedProjectId } = useParams();
  const [searchParams] = useSearchParams();
  const selectedSectionId = searchParams.get('section');

  // Загрузка разделов выбранного проекта
  const { sections, loading: sectionsLoading, error: sectionsError, refresh: sectionsRefresh } =
    useSections(selectedProjectId, userId);

  // Состояние модального окна создания проекта
  const [createOpened, { open: openCreate, close: closeCreate }] = useDisclosure(false);

  // Состояние переименования проекта
  const [renameProject, setRenameProject] = useState(null);

  // Состояние удаления проекта
  const [removeProject, setRemoveProject] = useState(null);
  const [removing, setRemoving] = useState(false);

  // ------------------------------------------------------------------
  // Обработка создания проекта
  // ------------------------------------------------------------------

  const handleCreate = useCallback(
    async (projectName, sectionName) => {
      const result = await onCreate(projectName, sectionName);
      if (result.success) {
        // Навигация произойдёт внутри CreateProjectModal через notifications
        // Но здесь мы тоже можем навигировать:
        if (result.data?.project) {
          navigate(`/projects/${result.data.project.id}`);
        }
      }
      return result;
    },
    [onCreate, navigate],
  );

  // ------------------------------------------------------------------
  // Навигация
  // ------------------------------------------------------------------

  const handleProjectClick = useCallback(
    (id) => {
      navigate(`/projects/${id}`);
    },
    [navigate],
  );

  // ------------------------------------------------------------------
  // Переименование проекта
  // ------------------------------------------------------------------

  const handleRenameOpen = useCallback((project) => {
    setRenameProject(project);
  }, []);

  const handleRenameClose = useCallback(() => {
    setRenameProject(null);
  }, []);

  // ------------------------------------------------------------------
  // Удаление проекта
  // ------------------------------------------------------------------

  const handleRemoveOpen = useCallback((project) => {
    setRemoveProject(project);
  }, []);

  const handleRemoveClose = useCallback(() => {
    setRemoveProject(null);
    setRemoving(false);
  }, []);

  const handleRemoveConfirm = useCallback(async () => {
    if (!removeProject || !onRemove) return;

    setRemoving(true);
    try {
      const result = await onRemove(removeProject.id);
      if (result?.success) {
        // Если удалили текущий активный проект — навигация на /projects
        if (removeProject.id === selectedProjectId) {
          navigate('/projects');
        }
      }
    } catch {
      // Ошибка обрабатывается внутри useProjects.remove
    } finally {
      setRemoving(false);
      setRemoveProject(null);
    }
  }, [removeProject, onRemove, selectedProjectId, navigate]);

  // ------------------------------------------------------------------
  // Рендер контента
  // ------------------------------------------------------------------

  // Загрузка
  if (projectsLoading) {
    return (
      <Flex
        direction="column"
        style={{
          width: SIDEBAR_WIDTH,
          minWidth: SIDEBAR_WIDTH,
          backgroundColor: 'var(--ra-bg-sidebar)',
          borderRight: `1px solid var(--ra-border-subtle)`,
          height: '100%',
        }}
      >
        <Flex
          direction="column"
          style={{ padding: '20px 16px 12px 16px' }}
        >
          <Text
            size="sm"
            weight={500}
            c="textPrimary"
            style={{
              fontFamily: 'RussoOne, sans-serif',
              fontSize: '16px',
              letterSpacing: '0.04em',
              lineHeight: '1.3',
              marginBottom: '6px',
            }}
          >
            Reference Archive
          </Text>
          <Text size="xs" c="textMuted" style={{ lineHeight: '1.4' }}>
            Визуальный архив референсов
          </Text>
        </Flex>
        <Divider style={{ margin: '0 8px' }} />
        <Flex justify="center" align="center" style={{ flex: 1 }}>
          <Loader size="sm" />
        </Flex>
      </Flex>
    );
  }

  // Ошибка
  if (projectsError) {
    return (
      <Flex
        direction="column"
        style={{
          width: SIDEBAR_WIDTH,
          minWidth: SIDEBAR_WIDTH,
          backgroundColor: 'var(--ra-bg-sidebar)',
          borderRight: `1px solid var(--ra-border-subtle)`,
          height: '100%',
        }}
      >
        <Flex
          direction="column"
          style={{ padding: '20px 16px 12px 16px' }}
        >
          <Text
            size="sm"
            weight={500}
            c="textPrimary"
            style={{
              fontFamily: 'RussoOne, sans-serif',
              fontSize: '16px',
              letterSpacing: '0.04em',
              lineHeight: '1.3',
              marginBottom: '6px',
            }}
          >
            Reference Archive
          </Text>
          <Text size="xs" c="textMuted" style={{ lineHeight: '1.4' }}>
            Визуальный архив референсов
          </Text>
        </Flex>
        <Divider style={{ margin: '0 8px' }} />
        <Flex direction="column" align="center" style={{ flex: 1, padding: '24px 16px' }}>
          <Text c="var(--ra-error)" size="sm" mb="sm">
            Ошибка загрузки данных
          </Text>
          <ActionIcon
            variant="subtle"
            onClick={onRefresh}
            size="sm"
            style={{ color: 'var(--ra-accent-secondary)' }}
          >
            Повторить
          </ActionIcon>
        </Flex>
      </Flex>
    );
  }

  // Успешный рендер (включая пустой список)
  return (
    <Flex
      direction="column"
      style={{
        width: SIDEBAR_WIDTH,
        minWidth: SIDEBAR_WIDTH,
        backgroundColor: 'var(--ra-bg-sidebar)',
        borderRight: `1px solid var(--ra-border-subtle)`,
        height: '100%',
      }}
    >
      {/* Верхняя секция: название */}
      <Flex
        direction="column"
        style={{ padding: '20px 16px 12px 16px' }}
      >
        <Text
          size="sm"
          weight={400}
          c="textPrimary"
          style={{
            fontFamily: 'RussoOne, sans-serif',
            fontSize: '16px',
            letterSpacing: '0.04em',
            lineHeight: '1.3',
            marginBottom: '6px',
          }}
        >
          Reference Archive
        </Text>
        <Text size="xs" c="textMuted" style={{ lineHeight: '1.4' }}>
          Визуальный архив референсов
        </Text>
      </Flex>

      <Divider style={{ margin: '0 8px' }} />

      {/* Список проектов */}
      <ScrollArea style={{ flex: 1 }}>
        <Flex direction="column" style={{ padding: '16px 8px 8px 8px', gap: '2px' }}>
          {/* Кнопка «Создать проект» — видна всегда */}
          <ActionIcon
            variant="transparent"
            size="sm"
            style={{
              alignSelf: 'flex-start',
              marginBottom: '4px',
              paddingLeft: '4px',
              color: 'var(--ra-text-muted)',
            }}
            title="Создать проект"
            onClick={openCreate}
          >
            <Plus size={16} />
          </ActionIcon>

          {projects.length === 0 ? (
            <Text c="textMuted" size="sm" style={{ padding: '8px 12px' }}>
              Нет проектов
            </Text>
          ) : (
            projects.map((project) => {
              const isSelected = project.id === selectedProjectId;

              return (
                <NavLink
                  key={project.id}
                  label={project.name}
                  leftSection={<Folder size={16} />}
                  active={isSelected}
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--ra-accent-primary-subtle)'
                      : 'transparent',
                    borderRadius: '6px',
                  }}
                  onClick={() => handleProjectClick(project.id)}
                  rightSection={
                    <Menu
                      position="right-start"
                      trapFocus
                      transitionProps={{ transition: 'pop' }}
                    >
                      <Menu.Target>
                        <ActionIcon
                          size="sm"
                          variant="transparent"
                          style={{ color: 'var(--ra-text-muted)' }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = 'var(--ra-text-primary)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = 'var(--ra-text-muted)';
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreVertical size={14} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          leftSection={<Pencil size={14} />}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRenameOpen(project);
                          }}
                        >
                          Переименовать
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<Trash2 size={14} />}
                          color="var(--ra-error)"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveOpen(project);
                          }}
                        >
                          Удалить
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  }
                  styles={{
                    label: {
                      fontSize: '15px',
                      fontWeight: 600,
                      color: 'var(--ra-text-primary)',
                      whiteSpace: 'normal',
                      overflowWrap: 'break-word',
                      height: 'auto',
                    },
                  }}
                />
              );
            })
          )}
        </Flex>
      </ScrollArea>

      {/* Модальное окно создания проекта */}
      <CreateProjectModal
        opened={createOpened}
        onClose={closeCreate}
        onCreate={handleCreate}
      />

      {/* Модальное окно переименования проекта */}
      <RenameProjectModal
        opened={!!renameProject}
        onClose={handleRenameClose}
        project={renameProject}
        onUpdate={onUpdateName}
      />

      {/* Модальное окно подтверждения удаления проекта */}
      <DeleteConfirmModal
        opened={!!removeProject}
        onClose={handleRemoveClose}
        onConfirm={handleRemoveConfirm}
        loading={removing}
        title="Удалить проект?"
        message="Проект, все его разделы и референсы внутри будут удалены без возможности восстановления."
      />
    </Flex>
  );
}
