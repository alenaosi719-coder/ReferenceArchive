import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../app/AuthProvider';
import ProjectService from '../services/projectService';

/**
 * useProjects — хук загрузки и CRUD проектов.
 *
 * Вызывается ровно один раз в AppLayout.
 * Возвращаемые CRUD-функции передаются в Sidebar через props.
 *
 * Состояния:
 * - loading=true, error=null, projects=[]      → Loader
 * - loading=false, error=null, projects=[]      → «Нет проектов»
 * - loading=false, error=null, projects=[...]   → Список проектов
 * - loading=false, error=string, projects=[...] → Ошибка + «Повторить»
 *
 * ARCHITECTURE.md §11
 */

export default function useProjects() {
  const { userId } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ------------------------------------------------------------------
  // Загрузка
  // ------------------------------------------------------------------

  const load = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await ProjectService.getAll(userId);
      setProjects(data || []);
    } catch (e) {
      setError('Ошибка загрузки данных');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  // ------------------------------------------------------------------
  // CRUD-обёртки
  // ------------------------------------------------------------------

  /**
   * @param {string} projectName
   * @param {string} sectionName
   * @returns {Promise<{ success: boolean, data?: { project: Object, section: Object }, error?: string }>}
   */
  const create = useCallback(
    async (projectName, sectionName) => {
      try {
        const data = await ProjectService.createProjectWithSection({
          userId,
          projectName,
          sectionName,
        });
        // Обновляем список без повторного запроса
        setProjects((prev) => [...prev, data.project]);
        return { success: true, data };
      } catch (e) {
        return { success: false, error: e.message };
      }
    },
    [userId],
  );

  /**
   * @param {string} projectId
   * @param {string} name
   * @returns {Promise<{ success: boolean, error?: string }>}
   */
  const updateName = useCallback(
    async (projectId, name) => {
      try {
        const updated = await ProjectService.updateProject(projectId, { name }, userId);
        setProjects((prev) =>
          prev.map((p) => (p.id === projectId ? updated : p)),
        );
        return { success: true };
      } catch (e) {
        return { success: false, error: e.message };
      }
    },
    [userId],
  );

  /**
   * @param {string} projectId
   * @returns {Promise<{ success: boolean, error?: string }>}
   */
  const remove = useCallback(
    async (projectId) => {
      try {
        await ProjectService.deleteProjectCascade(projectId, userId);
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
        return { success: true };
      } catch (e) {
        return { success: false, error: e.message };
      }
    },
    [userId],
  );

  // ------------------------------------------------------------------
  // Возврат
  // ------------------------------------------------------------------

  return {
    projects,
    loading,
    error,
    refresh: load,
    create,
    updateName,
    remove,
  };
}
