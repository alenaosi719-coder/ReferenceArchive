import { Text, ActionIcon, Tooltip } from '@mantine/core';
import { Folder, Pencil, Trash2 } from 'lucide-react';

/**
 * ProjectCard — карточка проекта для экрана «Мои проекты».
 *
 * Отображает:
 * - Иконку Folder + название проекта
 * - Кнопки действий (появляются при hover)
 *
 * Клик по основной части → навигация на `/projects/:projectId`.
 * Клик по иконкам действий → открытие соответствующей модалки.
 * Действия останавливают всплытие события, чтобы не срабатывала навигация.
 *
 * DESIGN.md §5 — умеренное скругление, бордюр вместо тени
 * DESIGN.md §2 — тёмные поверхности
 */

export default function ProjectCard({ project, onNavigate, onRename, onDelete }) {
  const handleClick = () => {
    if (!onNavigate) return;
    onNavigate(project.id);
  };

  return (
    <div
      className="project-card"
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {/* Название проекта с иконкой и действиями */}
      <div className="project-card-header">
        <Folder size={20} style={{ color: 'var(--ra-text-muted)', flexShrink: 0 }} />
        <Text className="project-card-title">{project.name}</Text>
        {(onRename || onDelete) && (
          <div
            className="project-card-actions"
            onClick={(e) => e.stopPropagation()}
          >
            {onRename && (
              <Tooltip label="Переименовать" position="right" withArrow>
                <ActionIcon
                  variant="transparent"
                  size="sm"
                  color="var(--ra-accent-secondary)"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRename(project);
                  }}
                >
                  <Pencil size={14} />
                </ActionIcon>
              </Tooltip>
            )}
            {onDelete && (
              <Tooltip label="Удалить" position="right" withArrow>
                <ActionIcon
                  variant="transparent"
                  size="sm"
                  color="var(--ra-error)"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(project);
                  }}
                >
                  <Trash2 size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
