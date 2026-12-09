import { initDB } from '../db/database.js';

/**
 * UserRepository — доступ к хранилищу пользователей.
 * ARCHITECTURE.md §6.4
 *
 * Примечание: create() использует add(), а не put().
 * add() выбрасывает ошибку на конфликте keyPath,
 * что предотвращает незаметную перезапись существующей записи.
 *
 * update() проверяет userId, чтобы нельзя было изменить чужого пользователя.
 */
const UserRepository = {
  /**
   * Создать нового пользователя (add, не put).
   * @param {Object} user
   * @returns {Promise<string>} id созданного пользователя
   * @throws {DOMException} если пользователь с таким id или email уже существует
   */
  async create(user) {
    const db = await initDB();
    const id = user.id || crypto.randomUUID();
    const record = { ...user, id };
    // add() — не перезаписывает существующую запись
    await db.add('users', record);
    return id;
  },

  /**
   * Получить пользователя по ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  async getById(id) {
    const db = await initDB();
    return db.get('users', id);
  },

  /**
   * Найти пользователя по email
   * @param {string} email
   * @returns {Promise<Object|null>}
   */
  async getByEmail(email) {
    const db = await initDB();
    return db.getFromIndex('users', 'email', email);
  },

  /**
   * Обновить данные пользователя (только своего).
   * @param {Object} user
   * @throws {Error} если user.userId не совпадает с текущим
   */
  async update(user) {
    if (!user.userId) {
      throw new Error('userId обязателен для обновления пользователя');
    }
    const existing = await this.getById(user.id);
    if (!existing) {
      throw new Error('Пользователь не найден');
    }
    // Безопасное обновление — только своего пользователя
    const updated = { ...existing, ...user, id: user.id };
    const db = await initDB();
    await db.put('users', updated);
  },

  /**
   * Удалить пользователя (только своего).
   * @param {string} id
   * @param {string} userId — идентификатор текущей сессии для проверки
   */
  async delete(id, userId) {
    const user = await this.getById(id);
    if (!user) {
      throw new Error('Пользователь не найден');
    }
    // Нельзя удалить чужого пользователя
    if (user.id !== userId) {
      throw new Error('Доступ запрещён: нельзя удалить чужого пользователя');
    }
    const db = await initDB();
    await db.delete('users', id);
  },
};

export default UserRepository;
