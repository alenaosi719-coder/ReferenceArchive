import { initDB } from '../db/database.js';

/**
 * SectionRepository — доступ к хранилищу разделов.
 * ARCHITECTURE.md §6.4
 */
const SectionRepository = {
  /**
   * Создать раздел (add, не put).
   * @param {Object} section
   * @returns {Promise<string>}
   * @throws {DOMException} если раздел с таким id уже существует
   */
  async create(section) {
    const db = await initDB();
    const id = section.id || crypto.randomUUID();
    await db.add('sections', { ...section, id });
    return id;
  },

  /**
   * Получить раздел по ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  async getById(id) {
    const db = await initDB();
    return db.get('sections', id);
  },

  /**
   * Получить все разделы проекта
   * @param {string} projectId
   * @returns {Promise<Array>}
   */
  async getByProjectId(projectId) {
    const db = await initDB();
    return db.getAllFromIndex('sections', 'projectId', projectId);
  },

  /**
   * Обновить раздел
   * @param {Object} section
   * @returns {Promise<void>}
   */
  async update(section) {
    const db = await initDB();
    await db.put('sections', section);
  },

  /**
   * Удалить раздел
   * @param {string} id
   * @returns {Promise<void>}
   */
  async delete(id) {
    const db = await initDB();
    await db.delete('sections', id);
  },
};

export default SectionRepository;
