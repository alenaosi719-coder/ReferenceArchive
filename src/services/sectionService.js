import { openDB } from 'idb';
import { getDBName, getDBVersion } from '../db/database.js';
import ProjectRepository from '../repositories/projectRepository.js';
import SectionRepository from '../repositories/sectionRepository.js';

/**
 * SectionService — бизнес-логика для разделов.
 * Обеспечивает безопасные update/delete с проверкой userId.
 * ARCHITECTURE.md §6.5
 */
const SectionService = {
  /**
   * Создать раздел внутри существующего проекта.
   *
   * 1. Проверяет существование проекта.
   * 2. Проверяет принадлежность проекта userId.
   * 3. Проверяет, что название не пустое.
   * 4. Создаёт раздел с userId, projectId, timestamp'ами.
   *
   * @param {string} projectId
   * @param {string} sectionName
   * @param {string} userId
   * @returns {Promise<Object>} созданный раздел
   * @throws {Error} — проект не найден / чужой проект / пустое название
   */
  async createSection(projectId, sectionName, userId) {
    if (!sectionName || !sectionName.trim()) {
      throw new Error('Введите название раздела');
    }

    const project = await ProjectRepository.getById(projectId);
    if (!project) {
      throw new Error('Проект не найден');
    }
    if (project.userId !== userId) {
      throw new Error('Доступ запрещён: чужой проект');
    }

    const now = new Date().toISOString();
    const section = {
      id: crypto.randomUUID(),
      projectId,
      userId,
      name: sectionName.trim(),
      createdAt: now,
      updatedAt: now,
    };

    await SectionRepository.create(section);
    return section;
  },

  /**
   * Получить все разделы проекта с проверкой владения.
   *
   * 1. Проверяет существование проекта.
   * 2. Проверяет принадлежность проекта userId.
   * 3. Получает разделы проекта через SectionRepository.
   * 4. Проверяет принадлежность каждого раздела userId.
   *
   * @param {string} projectId
   * @param {string} userId
   * @returns {Promise<Array>} массив разделов
   * @throws {Error} — проект не найден / чужой проект / чужие разделы
   */
  async getAllByProject(projectId, userId) {
    const project = await ProjectRepository.getById(projectId);
    if (!project) {
      throw new Error('Проект не найден');
    }
    if (project.userId !== userId) {
      throw new Error('Доступ запрещён: чужой проект');
    }

    const sections = await SectionRepository.getByProjectId(projectId);
    for (const section of sections) {
      if (section.userId !== userId) {
        throw new Error('Доступ запрещён: чужой раздел');
      }
    }

    return sections;
  },

  /**
   * Обновить раздел (безопасно — проверяет userId и projectId).
   * Нельзя изменить userId или projectId существующей сущности.
   * @param {string} sectionId
   * @param {Object} updates — поля для обновления
   * @param {string} userId
   * @returns {Promise<Object>} обновлённый раздел
   */
  async updateSection(sectionId, updates, userId) {
    const db = await openDB(getDBName(), getDBVersion());

    const section = await db.get('sections', sectionId);
    if (!section) {
      throw new Error('Раздел не найден');
    }
    if (section.userId !== userId) {
      throw new Error('Доступ запрещён: чужой раздел');
    }

    // Нельзя изменить userId или projectId
    if (updates.userId && updates.userId !== userId) {
      throw new Error('Изменение userId запрещено');
    }
    if (updates.projectId && updates.projectId !== section.projectId) {
      throw new Error('Изменение projectId запрещено');
    }

    const updatedSection = {
      ...section,
      ...updates,
      id: sectionId,
      userId: section.userId,
      projectId: section.projectId,
      updatedAt: new Date().toISOString(),
    };

    await db.put('sections', updatedSection);
    return updatedSection;
  },

  /**
   * Удалить раздел с каскадом (безопасно — проверяет userId).
   * @param {string} sectionId
   * @param {string} userId
   * @returns {Promise<void>}
   */
  async deleteSection(sectionId, userId) {
    const db = await openDB(getDBName(), getDBVersion());

    const section = await db.get('sections', sectionId);
    if (!section || section.userId !== userId) {
      throw new Error('Доступ запрещён: чужой раздел');
    }

    const refs = await db.getAllFromIndex('references', 'sectionId', sectionId);

    const tx = db.transaction(['sections', 'references'], 'readwrite');
    const sectionStore = tx.objectStore('sections');
    const refStore = tx.objectStore('references');

    for (const ref of refs) {
      if (ref.userId !== userId) {
        throw new Error('Доступ запрещён: чужой референс');
      }
      await refStore.delete(ref.id);
    }

    await sectionStore.delete(sectionId);
    await tx.done;
  },
};

export default SectionService;
