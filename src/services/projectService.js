import { openDB } from 'idb';
import { getDBName, getDBVersion } from '../db/database.js';
import ProjectRepository from '../repositories/projectRepository.js';
import SectionRepository from '../repositories/sectionRepository.js';
import ReferenceRepository from '../repositories/referenceRepository.js';

/**
 * ProjectService — бизнес-логика для проектов и разделов.
 * Объединяет репозитории в атомарные транзакции IndexedDB.
 * ARCHITECTURE.md §6.5
 */
const ProjectService = {
  /**
   * Получить все проекты пользователя.
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  async getAll(userId) {
    return ProjectRepository.getByUserId(userId);
  },

  /**
   * Создать проект вместе с первым разделом в одной транзакции.
   * @param {Object} params
   * @param {string} params.userId
   * @param {string} params.projectName
   * @param {string} params.sectionName
   * @returns {Promise<{ project: Object, section: Object }>}
   */
  async createProjectWithSection({ userId, projectName, sectionName }) {
    if (!userId || !projectName || !sectionName) {
      throw new Error('userId, projectName и sectionName обязательны');
    }

    const projectId = crypto.randomUUID();
    const sectionId = crypto.randomUUID();
    const now = new Date().toISOString();

    const project = {
      id: projectId,
      userId,
      name: projectName,
      createdAt: now,
      updatedAt: now,
    };

    const section = {
      id: sectionId,
      projectId,
      userId,
      name: sectionName,
      createdAt: now,
      updatedAt: now,
    };

    const db = await openDB(getDBName(), getDBVersion());

    const tx = db.transaction(['projects', 'sections', 'references'], 'readwrite');
    const projectStore = tx.objectStore('projects');
    const sectionStore = tx.objectStore('sections');
    const refStore = tx.objectStore('references');

    await projectStore.put(project);
    await sectionStore.put(section);
    await tx.done;

    return { project, section };
  },

  /**
   * Обновить проект (безопасно — проверяет userId).
   * Нельзя изменить userId существующей сущности.
   * @param {string} projectId
   * @param {Object} updates — поля для обновления (name и т.д.)
   * @param {string} userId
   * @returns {Promise<Object>} обновлённый проект
   */
  async updateProject(projectId, updates, userId) {
    const db = await openDB(getDBName(), getDBVersion());

    const project = await db.get('projects', projectId);
    if (!project) {
      throw new Error('Проект не найден');
    }
    if (project.userId !== userId) {
      throw new Error('Доступ запрещён: чужой проект');
    }

    // Нельзя изменить userId
    if (updates.userId && updates.userId !== userId) {
      throw new Error('Изменение userId запрещено');
    }

    const updatedProject = {
      ...project,
      ...updates,
      id: projectId,
      userId: project.userId, // принудительно оставляем старый userId
      updatedAt: new Date().toISOString(),
    };

    await db.put('projects', updatedProject);
    return updatedProject;
  },

  /**
   * Удалить проект (безопасно — проверяет userId).
   * Публичный алиас для deleteProjectCascade.
   * @param {string} projectId
   * @param {string} userId
   * @returns {Promise<void>}
   */
  async deleteProject(projectId, userId) {
    await this.deleteProjectCascade(projectId, userId);
  },

  /**
   * Каскадное удаление проекта: референсы → разделы → проект.
   * Всё в одной readwrite-транзакции.
   *
   * Порядок операций:
   * 1. Чтение и проверка проекта (существование + ownership).
   * 2. Чтение и проверка всех разделов проекта.
   * 3. Чтение и проверка всех референсов проекта.
   * 4. Удаление референсов.
   * 5. Удаление разделов.
   * 6. Удаление проекта.
   * 7. await tx.done.
   *
   * При любой ошибке (включая проверку ownership) — транзакция abort,
   * исходная ошибка пробрасывается наружу.
   *
   * @param {string} projectId
   * @param {string} userId
   * @returns {Promise<void>}
   */
  async deleteProjectCascade(projectId, userId) {
    const db = await openDB(getDBName(), getDBVersion());

    const tx = db.transaction(['projects', 'sections', 'references'], 'readwrite');
    const txDone = tx.done; // Сохраняем Promise завершения сразу
    const projectStore = tx.objectStore('projects');
    const sectionStore = tx.objectStore('sections');
    const refStore = tx.objectStore('references');

    try {
      // ---------------------------------------------------------------
      // 1. Проверка проекта
      // ---------------------------------------------------------------
      const project = await projectStore.get(projectId);
      if (!project) {
        throw new Error('Проект не найден');
      }
      if (project.userId !== userId) {
        throw new Error('Доступ запрещён: чужой проект');
      }

      // ---------------------------------------------------------------
      // 2. Проверка разделов
      // ---------------------------------------------------------------
      const sections = await sectionStore.index('projectId').getAll(projectId);

      for (const section of sections) {
        if (section.userId !== userId) {
          throw new Error('Доступ запрещён: чужой раздел в проекте');
        }
      }

      // ---------------------------------------------------------------
      // 3. Проверка референсов
      // ---------------------------------------------------------------
      const refs = await refStore.index('projectId').getAll(projectId);

      for (const ref of refs) {
        if (ref.userId !== userId) {
          throw new Error('Доступ запрещён: чужой референс');
        }
      }

      // ---------------------------------------------------------------
      // 4. Удаление референсов
      // ---------------------------------------------------------------
      for (const ref of refs) {
        await refStore.delete(ref.id);
      }

      // ---------------------------------------------------------------
      // 5. Удаление разделов
      // ---------------------------------------------------------------
      for (const section of sections) {
        await sectionStore.delete(section.id);
      }

      // ---------------------------------------------------------------
      // 6. Удаление проекта
      // ---------------------------------------------------------------
      await projectStore.delete(projectId);

      // ---------------------------------------------------------------
      // 7. Дожидаемся коммита
      // ---------------------------------------------------------------
      await tx.done;
    } catch (e) {
      // Пытаемся abort, если транзакция ещё активна.
      // tx.abort() безопасна при повторном вызове и при уже завершённой транзакции.
      try { tx.abort(); } catch (_) { /* транзакция уже завершена — игнорируем */ }

      // Обязательно ждём завершения транзакции, чтобы не оставить
      // необработанный rejection (abort или original error).
      await txDone.catch(() => { /* уже обработан */ });

      // Пробрасываем исходную ошибку (не AbortError)
      throw e;
    }
  },

};

export default ProjectService;
