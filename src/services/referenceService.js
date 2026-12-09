import { openDB } from 'idb';
import { getDBName, getDBVersion } from '../db/database.js';
import ReferenceRepository from '../repositories/referenceRepository.js';
import ProjectRepository from '../repositories/projectRepository.js';
import SectionRepository from '../repositories/sectionRepository.js';
import { validateReferenceForm } from '../utils/validation.js';
import { validateImageFile, isSupportedImage } from '../utils/imageUtils.js';

/**
 * ReferenceService — бизнес-логика для референсов.
 * Обеспечивает безопасные update/delete с проверкой userId.
 * Использует ReferenceRepository для всех операций IndexedDB.
 * ARCHITECTURE.md §6.5
 */
const ReferenceService = {
  /**
   * Обновить референс (безопасно — проверяет userId).
   * Нельзя изменить userId существующей сущности.
   * @param {string} referenceId
   * @param {Object} updates — поля для обновления
   * @param {string} userId
   * @returns {Promise<Object>} обновлённый референс
   */
  async updateReference(referenceId, updates, userId) {
    const db = await openDB(getDBName(), getDBVersion());

    const ref = await db.get('references', referenceId);
    if (!ref) {
      throw new Error('Референс не найден');
    }
    if (ref.userId !== userId) {
      throw new Error('Доступ запрещён: чужой референс');
    }

    // Нельзя изменить userId, projectId или sectionId
    if (updates.userId && updates.userId !== userId) {
      throw new Error('Изменение userId запрещено');
    }
    if (updates.projectId && updates.projectId !== ref.projectId) {
      throw new Error('Изменение projectId запрещено');
    }
    if (updates.sectionId && updates.sectionId !== ref.sectionId) {
      throw new Error('Изменение sectionId запрещено');
    }

    const updatedRef = {
      ...ref,
      ...updates,
      id: referenceId,
      userId: ref.userId,
      projectId: ref.projectId,
      sectionId: ref.sectionId,
      updatedAt: new Date().toISOString(),
    };

    await db.put('references', updatedRef);
    return updatedRef;
  },

  /**
   * Удалить референс (безопасно — проверяет userId).
   * @param {string} referenceId
   * @param {string} userId
   * @returns {Promise<void>}
   */
  async deleteReference(referenceId, userId) {
    const db = await openDB(getDBName(), getDBVersion());

    const ref = await db.get('references', referenceId);
    if (!ref || ref.userId !== userId) {
      throw new Error('Доступ запрещён: чужой референс');
    }

    await db.delete('references', referenceId);
  },

  // ------------------------------------------------------------------
  // Создание
  // ------------------------------------------------------------------

  /**
   * Создать референс.
   * Выполняет полную валидацию, проверку владения проектом/разделом,
   * установку дефолтных значений и таймстемпов.
   *
   * @param {Object} referenceData
   * @param {File | Blob} referenceData.image — исходное изображение
   * @param {string} referenceData.title — название
   * @param {string} referenceData.projectId — идентификатор проекта
   * @param {string} referenceData.sectionId — идентификатор раздела
   * @param {string} [referenceData.note] — заметка
   * @param {string} [referenceData.sourceUrl] — ссылка на источник
   * @param {Array} [referenceData.palette] — палитра
   * @param {string} userId — идентификатор текущего пользователя
   * @returns {Promise<Object>} полный объект созданного референса
   * @throws {Error} при валидации или проверке владения
   */
  async createReference(referenceData, userId) {
    // 1. Валидация формы
    const validation = validateReferenceForm({
      image: referenceData.image,
      title: referenceData.title,
      sourceUrl: referenceData.sourceUrl,
    });
    if (!validation.valid) {
      throw new Error(validation.errors.join('; '));
    }

    // 2. Проверка MIME-типа напрямую из image.type (без доверенных внешних значений)
    if (!referenceData.image.type || !isSupportedImage(referenceData.image.type)) {
      throw new Error('Поддерживаются форматы: JPG, PNG, WebP');
    }

    // 3. Проверка проекта
    const project = await ProjectRepository.getById(referenceData.projectId);
    if (!project) {
      throw new Error('Проект не найден');
    }
    if (project.userId !== userId) {
      throw new Error('Доступ запрещён: чужой проект');
    }

    // 4. Проверка раздела
    const section = await SectionRepository.getById(referenceData.sectionId);
    if (!section) {
      throw new Error('Раздел не найден');
    }
    if (section.userId !== userId) {
      throw new Error('Доступ запрещён: чужой раздел');
    }
    if (section.projectId !== referenceData.projectId) {
      throw new Error('Раздел не принадлежит проекту');
    }

    // 5. Подготовка записи
    const now = new Date().toISOString();
    const reference = {
      id: crypto.randomUUID(),
      projectId: referenceData.projectId,
      sectionId: referenceData.sectionId,
      userId,
      title: referenceData.title.trim(),
      imageBlob: referenceData.image,
      imageType: referenceData.image.type,
      note: referenceData.note || null,
      sourceUrl: referenceData.sourceUrl?.trim() || null,
      palette: Array.isArray(referenceData.palette) ? referenceData.palette : [],
      paletteMeta: {
        isManual: false,
        lastEditedAt: null,
      },
      createdAt: now,
      updatedAt: now,
    };

    // 6. Сохранение через репозиторий
    try {
      await ReferenceRepository.create(reference);
    } catch (e) {
      if (e.name === 'QuotaExceededError') {
        throw new Error('Недостаточно места для сохранения изображения');
      }
      throw e;
    }

    return reference;
  },

  // ------------------------------------------------------------------
  // Получение одного референса
  // ------------------------------------------------------------------

  /**
   * Получить один референс по ID с проверкой владения.
   * @param {string} referenceId
   * @param {string} userId
   * @returns {Promise<Object>}
   * @throws {Error} — референс не найден / чужой референс
   */
  async getReferenceById(referenceId, userId) {
    const ref = await ReferenceRepository.getById(referenceId);
    if (!ref) {
      throw new Error('Референс не найден');
    }
    if (ref.userId !== userId) {
      throw new Error('Доступ запрещён: чужой референс');
    }
    return ref;
  },

  // ------------------------------------------------------------------
  // Получение по разделу
  // ------------------------------------------------------------------

  /**
   * Получить все референсы раздела с проверкой владения.
   * Сначала проверяет существование и принадлежность раздела,
   * затем фильтрует референсы по userId.
   *
   * @param {string} sectionId
   * @param {string} userId
   * @returns {Promise<Array>}
   * @throws {Error} — раздел не найден / чужой раздел
   */
  async getAllBySection(sectionId, userId) {
    const section = await SectionRepository.getById(sectionId);
    if (!section) {
      throw new Error('Раздел не найден');
    }
    if (section.userId !== userId) {
      throw new Error('Доступ запрещён: чужой раздел');
    }

    const refs = await ReferenceRepository.getBySectionId(sectionId);
    return refs.filter(r => r.userId === userId);
  },

  /**
   * Получить последние N референсов раздела с проверкой владения.
   *
   * @param {string} sectionId
   * @param {string} userId
   * @param {number} [limit=3]
   * @returns {Promise<Array>}
   * @throws {Error} — раздел не найден / чужой раздел
   */
  async getRecentBySection(sectionId, userId, limit = 3) {
    const section = await SectionRepository.getById(sectionId);

    if (!section) {
      throw new Error('Раздел не найден');
    }

    if (section.userId !== userId) {
      throw new Error('Доступ запрещён: чужой раздел');
    }

    return ReferenceRepository.getRecentBySection(sectionId, userId, limit);
  },

  /**
   * Получить количество референсов раздела с проверкой владения.
   * Не загружает blob-данные — только cursor с подсчётом.
   *
   * @param {string} sectionId
   * @param {string} userId
   * @returns {Promise<number>}
   * @throws {Error} — раздел не найден / чужой раздел
   */
  async getSectionReferenceCount(sectionId, userId) {
    const section = await SectionRepository.getById(sectionId);

    if (!section) {
      throw new Error('Раздел не найден');
    }

    if (section.userId !== userId) {
      throw new Error('Доступ запрещён: чужой раздел');
    }

    return ReferenceRepository.countBySectionId(sectionId, userId);
  },

  // ------------------------------------------------------------------
  // Получение по проекту
  // ------------------------------------------------------------------

  /**
   * Получить все референсы проекта с проверкой владения.
   * Сначала проверяет существование и принадлежность проекта,
   * затем фильтрует референсы по userId.
   *
   * @param {string} projectId
   * @param {string} userId
   * @returns {Promise<Array>}
   * @throws {Error} — проект не найден / чужой проект
   */
  async getAllByProject(projectId, userId) {
    const project = await ProjectRepository.getById(projectId);
    if (!project) {
      throw new Error('Проект не найден');
    }
    if (project.userId !== userId) {
      throw new Error('Доступ запрещён: чужой проект');
    }

    const refs = await ReferenceRepository.getByProjectId(projectId);
    return refs.filter(r => r.userId === userId);
  },
};

export default ReferenceService;
