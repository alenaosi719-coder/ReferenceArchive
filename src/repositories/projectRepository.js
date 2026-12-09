import { initDB } from '../db/database.js';

/**
 * ProjectRepository — доступ к хранилищу проектов.
 * ARCHITECTURE.md §6.4
 */
const ProjectRepository = {
  /**
   * Создать проект (add, не put).
   * @param {Object} project
   * @returns {Promise<string>}
   * @throws {DOMException} если проект с таким id уже существует
   */
  async create(project) {
    const db = await initDB();
    const id = project.id || crypto.randomUUID();
    await db.add('projects', { ...project, id });
    return id;
  },

  /**
   * Получить проект по ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  async getById(id) {
    const db = await initDB();
    return db.get('projects', id);
  },

  /**
   * Получить все проекты пользователя
   * @param {string} userId
   * @returns {Promise<Array>}
   */
  async getByUserId(userId) {
    const db = await initDB();
    return db.getAllFromIndex('projects', 'userId', userId);
  },

  /**
   * Обновить проект
   * @param {Object} project
   * @returns {Promise<void>}
   */
  async update(project) {
    const db = await initDB();
    await db.put('projects', project);
  },

  /**
   * Удалить проект
   * @param {string} id
   * @returns {Promise<void>}
   */
  async delete(id) {
    const db = await initDB();
    await db.delete('projects', id);
  },
};

export default ProjectRepository;
