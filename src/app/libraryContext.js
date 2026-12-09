import { createContext } from 'react';

/**
 * Контекст для передачи состояния библиотеки между Topbar и LibraryPage.
 * Содержит данные, загруженные useReferences и useSections, и projectId/sectionId из URL.
 *
 * Поля:
 * - projectId: string | null — из useParams
 * - sectionId: string | null — из useSearchParams
 * - references: Array — из useReferences
 * - loading: boolean — projectsLoading || refsLoading (без sectionsLoading)
 * - error: string | null — projectsError || refsError (без sectionsError)
 * - refresh: Function — refsRefresh
 * - projectName: string | null — название проекта
 * - sectionName: string | null — название раздела
 * - sections: Array — из useSections
 * - sectionsLoading: boolean — из useSections
 * - sectionsError: string | null — из useSections
 * - sectionsRefresh: Function — из useSections
 *
 * ARCHITECTURE.md §11
 */
const LibraryContext = createContext(null);

export default LibraryContext;
