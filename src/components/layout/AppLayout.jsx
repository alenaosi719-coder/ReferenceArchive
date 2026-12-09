import { Flex, ScrollArea } from '@mantine/core';
import { Outlet, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '../../app/AuthProvider';
import useProjects from '../../hooks/useProjects';
import useReferences from '../../hooks/useReferences';
import useSections from '../../hooks/useSections';
import LibraryContext from '../../app/libraryContext';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

/**
 * AppLayout — корневой layout-обёртка для авторизованного интерфейса.
 *
 * Структура:
 * - Sidebar (фиксированная ширина ~260px, фон --ra-bg-sidebar)
 * - Правая область (flex: 1):
 *   - Topbar (компактная высота 56px)
 *   - ScrollArea с основным содержимым (overflow: auto)
 *     - Outlet для вложенных маршрутов react-router v7
 *     - children для dev-маршрутов с явным JSX
 *
 * Состояние проектов и референсов вызывается один раз и передаётся
 * в Topbar и LibraryPage через LibraryContext.
 *
 * Сохранение scroll position:
 * - При переходе на страницу референса (/projects/:projectId/references/:referenceId)
 *   scroll библиотеки сохраняется в sessionStorage.
 * - При возврате — восстанавливается.
 *
 * ARCHITECTURE.md §13 — components/layout
 * DESIGN.md §6 — основная структура интерфейса
 */

export default function AppLayout({ children }) {
  const { projects, loading: projectsLoading, error: projectsError, refresh: projectsRefresh, create, updateName, remove } = useProjects();

  // Данные из URL
  const { projectId } = useParams();
  const [searchParams] = useSearchParams();
  const sectionId = searchParams.get('section');
  const location = useLocation();

  // Данные авторизации для передачи в контекст
  const { userId } = useAuth();

  // ------------------------------------------------------------------
  // Сохранение и восстановление scroll position
  // ------------------------------------------------------------------

  const scrollAreaRef = useRef(null);
  const prevPathRef = useRef(location.pathname);

  // Ключ для sessionStorage зависит от проекта и раздела
  const getScrollKey = () => `library-scroll-${projectId || 'none'}:${sectionId || 'none'}`;

  // Восстановление scroll при монтировании или смене projectId/sectionId
  useEffect(() => {
    if (!projectId) return;
    // Небольшая задержка для уверенности, что ScrollArea отрендерился
    const timer = setTimeout(() => {
      const saved = sessionStorage.getItem(getScrollKey());
      if (saved && scrollAreaRef.current) {
        const y = parseInt(saved, 10);
        if (!isNaN(y)) {
          scrollAreaRef.current.scrollTo({ top: y, behavior: 'auto' });
        }
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [projectId, sectionId]);

  // Сохранение scroll при переходе на страницу референса
  const isReferencePage = location.pathname.includes('/references/');

  useEffect(() => {
    // Сохраняем только при входе на страницу референса (из библиотеки)
    if (isReferencePage && prevPathRef.current !== location.pathname) {
      if (projectId && scrollAreaRef.current) {
        sessionStorage.setItem(getScrollKey(), String(scrollAreaRef.current.scrollTop));
      }
    }
    prevPathRef.current = location.pathname;
  }, [location.pathname, isReferencePage, projectId, getScrollKey]);

  // Данные референсов: когда sectionId отсутствует, передаём null вместо projectId
  // чтобы хук не загружал все референсы проекта
  const refsProjectId = sectionId ? projectId : null;
  const { references, loading: refsLoading, error: refsError, refresh: refsRefresh } = useReferences(refsProjectId, sectionId);

  // Данные разделов для отображения названия текущего раздела
  const { sections, loading: sectionsLoading, error: sectionsError, refresh: sectionsRefresh } = useSections(projectId, userId);

  // Названия проекта и раздела для контекста в LibraryPage
  const selectedProject = projects.find((p) => p.id === projectId) || null;
  const selectedSection = sections?.find((s) => s.id === sectionId) || null;

  // Единое состояние загрузки (projects + references) — БЕЗ sectionsLoading
  const loading = projectsLoading || refsLoading;
  const error = projectsError || refsError;

  return (
    <LibraryContext.Provider
      value={{
        projectId,
        sectionId,
        references,
        loading,
        error,
        refresh: refsRefresh,
        projectName: selectedProject?.name ?? null,
        sectionName: selectedSection?.name ?? null,
        sections,
        sectionsLoading,
        sectionsError,
        sectionsRefresh,
      }}
    >
      <Flex
        direction="row"
        style={{
          height: '100vh',
          width: '100%',
          backgroundColor: 'var(--ra-bg-main)',
        }}
      >
        <Sidebar
          projects={projects}
          projectsLoading={projectsLoading}
          projectsError={projectsError}
          onRefresh={projectsRefresh}
          onCreate={create}
          onUpdateName={updateName}
          onRemove={remove}
        />

        <Flex
          direction="column"
          style={{
            flex: 1,
            overflow: 'hidden',
          }}
        >
          <Topbar />

          <ScrollArea
            ref={scrollAreaRef}
            style={{ flex: 1, overflow: 'auto' }}
          >
            <Outlet />
            {children}
          </ScrollArea>
        </Flex>
      </Flex>
    </LibraryContext.Provider>
  );
}
