/**
 * Утилиты валидации для форм авторизации.
 */

/**
 * Базовая проверка формата email.
 * Проверяет наличие символа @ и корректных частей до и после него.
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
  // Простая, но достаточная проверка:
  // есть текст, затем @, затем текст, затем ., затем минимум 2 символа
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Нормализация email: удаление пробелов по краям и приведение к нижнему регистру.
 * @param {string} email
 * @returns {string}
 */
export function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

/**
 * Проверка полей для регистрации.
 * @param {Object} fields
 * @param {string} fields.name — имя пользователя
 * @param {string} fields.email — email
 * @param {string} fields.password — пароль
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRegistration(fields) {
  const errors = [];
  const { name, email, password } = fields || {};

  if (!name || !name.trim()) {
    errors.push('Введите имя');
  }

  const normalizedEmail = email ? normalizeEmail(email) : null;

  if (!normalizedEmail) {
    errors.push('Введите email');
  } else if (!isValidEmail(normalizedEmail)) {
    errors.push('Введите корректный email');
  }

  if (!password) {
    errors.push('Введите пароль');
  } else if (password.length < 6) {
    errors.push('Пароль должен содержать минимум 6 символов');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Проверка полей для входа.
 * @param {Object} fields
 * @param {string} fields.email — email
 * @param {string} fields.password — пароль
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateLogin(fields) {
  const errors = [];
  const { email, password } = fields || {};

  const normalizedEmail = email ? normalizeEmail(email) : null;

  if (!normalizedEmail) {
    errors.push('Введите email');
  } else if (!isValidEmail(normalizedEmail)) {
    errors.push('Введите корректный email');
  }

  if (!password) {
    errors.push('Введите пароль');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Проверка полей формы референса.
 * @param {Object} fields
 * @param {File | Blob} [fields.image] — изображение
 * @param {string} [fields.title] — название
 * @param {string} [fields.note] — заметка (необязательно)
 * @param {string} [fields.sourceUrl] — ссылка на источник (необязательно)
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateReferenceForm(fields) {
  const errors = [];
  const { image, title, sourceUrl } = fields || {};

  // Изображение — обязательно
  if (!image) {
    errors.push('Добавьте изображение');
  }

  // Название — обязательно
  if (!title || !title.trim()) {
    errors.push('Введите название');
  }

  // sourceUrl — если указан, проверяем формат
  if (sourceUrl) {
    const trimmed = sourceUrl.trim();
    if (trimmed && !isValidUrl(trimmed)) {
      errors.push('Введите корректный URL');
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Проверяет, является ли строка валидным http(s) URL.
 * @param {string} urlString
 * @returns {boolean}
 */
function isValidUrl(urlString) {
  try {
    const url = new URL(urlString);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
