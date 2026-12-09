/**
 * Утилиты для работы с изображениями.
 * ARCHITECTURE.md §8
 */

const SUPPORTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const DEFAULT_MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

/**
 * Проверяет MIME-тип файла.
 * @param {string} mimeType
 * @returns {boolean}
 */
export function isSupportedImage(mimeType) {
  return SUPPORTED_MIME_TYPES.includes(mimeType);
}

/**
 * Проверяет максимальный размер файла.
 * @param {number} fileSizeBytes
 * @param {number} maxBytes
 * @returns {{ valid: boolean, error?: string }}
 */
export function isValidFileSize(fileSizeBytes, maxBytes) {
  if (typeof fileSizeBytes !== 'number' || isNaN(fileSizeBytes)) {
    return { valid: false, error: 'Невозможно проверить размер файла' };
  }
  if (fileSizeBytes > maxBytes) {
    const mb = Math.round(maxBytes / 1024 / 1024);
    return { valid: false, error: `Размер файла превышает ${mb} МБ` };
  }
  return { valid: true };
}

/**
 * Полная валидация файла изображения.
 * @param {File | Blob} file
 * @param {number} [maxBytes] — максимальный размер в байтах. По умолчанию 20 MB.
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateImageFile(file, maxBytes = DEFAULT_MAX_FILE_SIZE) {
  const errors = [];

  if (!file) {
    return { valid: false, errors: ['Добавьте изображение'] };
  }

  // MIME-тип может отсутствовать у Blob без name/type, но File обычно содержит
  const mimeType = file.type;

  if (!mimeType || !isSupportedImage(mimeType)) {
    errors.push('Поддерживаются форматы: JPG, PNG, WebP');
  }

  // Проверяем размер только если file.size доступен (есть у File и Blob)
  if (typeof file.size === 'number') {
    const sizeCheck = isValidFileSize(file.size, maxBytes);
    if (!sizeCheck.valid) {
      errors.push(sizeCheck.error);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Создаёт временный URL для Blob.
 * @param {Blob} blob
 * @returns {string}
 */
export function createImageURL(blob) {
  return URL.createObjectURL(blob);
}

/**
 * Освобождает временный URL.
 * @param {string} url
 */
export function revokeImageURL(url) {
  if (typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}
