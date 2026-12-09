import { initDB } from '../db/database.js';

/**
 * ReferenceRepository — доступ к хранилищу референсов.
 * ARCHITECTURE.md §6.4
 */
const ReferenceRepository = {
  /**
   * Создать референс (add, не put).
   * @param {Object} reference
   * @returns {Promise<string>}
   * @throws {DOMException} если референс с таким id уже существует
   */
  async create(reference) {
    const db = await initDB();
    const id = reference.id || crypto.randomUUID();
    await db.add('references', { ...reference, id });
    return id;
  },

  /**
   * Получить референс по ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  async getById(id) {
    const db = await initDB();
    return db.get('references', id);
  },

  /**
   * Получить все референсы проекта
   * @param {string} projectId
   * @returns {Promise<Array>}
   */
  async getByProjectId(projectId) {
    const db = await initDB();
    return db.getAllFromIndex('references', 'projectId', projectId);
  },

  /**
   * Получить все референсы раздела
   * @param {string} sectionId
   * @returns {Promise<Array>}
   */
  async getBySectionId(sectionId) {
    const db = await initDB();
    return db.getAllFromIndex('references', 'sectionId', sectionId);
  },

  /**
   * Обновить референс
   * @param {Object} reference
   * @returns {Promise<void>}
   */
  async update(reference) {
    const db = await initDB();
    await db.put('references', reference);
  },

  /**
   * Удалить референс
   * @param {string} id
   * @returns {Promise<void>}
   */
  async delete(id) {
    const db = await initDB();
    await db.delete('references', id);
  },

  /**
   * Получить количество референсов раздела для пользователя.
   * Использует индекс sectionId, фильтрует по userId.
   * Не загружает blob-данные — только cursor с подсчётом.
   *
   * @param {string} sectionId
   * @param {string} userId
   * @returns {Promise<number>}
   */
  async countBySectionId(sectionId, userId) {
    const db = await initDB();
    const tx = db.transaction('references', 'readonly');
    const index = tx.store.index('sectionId');
    let count = 0;
    let cursor = await index.openCursor(IDBKeyRange.only(sectionId));
    while (cursor) {
      if (cursor.value.userId === userId) {
        count++;
      }
      cursor = await cursor.continue();
    }
    await tx.done;
    return count;
  },

  /**
   * Получить последние N референсов раздела.
   * Использует составной индекс sectionId_createdAt.
   * Сортирует по createdAt убыванию (от новых к старым).
   * Фильтрует по userId.
   *
   * @param {string} sectionId
   * @param {string} userId
   * @param {number} [limit=3]
   * @returns {Promise<Array>}
   */
  async getRecentBySection(sectionId, userId, limit = 3) {
    if (!limit || limit <= 0) {
      return [];
    }

    const db = await initDB();

    try {
      const tx = db.transaction('references', 'readonly');
      const txDone = tx.done;
      const txDoneHandled = txDone.catch(() => {});

      const index = tx.store.index('sectionId_createdAt');

      const range = IDBKeyRange.bound(
        [sectionId, ''],
        [sectionId, '\uffff']
      );

      const results = [];

      let cursor = await index.openCursor(range, 'prev');

      while (cursor && results.length < limit) {
        if (cursor.value.userId === userId) {
          results.push(cursor.value);
        }
        cursor = await cursor.continue();
      }

      await txDone;
      return results;
    } catch (error) {
      // Fallback: если составной индекс sectionId_createdAt отсутствует,
      // используем базовый индекс sectionId с ручной фильтрацией и сортировкой
      const tx = db.transaction('references', 'readonly');
      const refs = await tx.store.index('sectionId').getAll(sectionId);
      await tx.done;

      return refs
        .filter((r) => r && r.userId === userId)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, limit);
    }
  },
};

export default ReferenceRepository;
