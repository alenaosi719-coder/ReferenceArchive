/**
 * AuthService — сервис аутентификации.
 * Реализует регистрацию, вход и хеширование паролей через Web Crypto API.
 *
 * Параметры PBKDF2:
 * - Алгоритм: SHA-256
 * - Итерации: 600 000
 * - Длина соли: 16 байт (128 бит)
 * - Длина выходного хеша: 32 байта (256 бит)
 *
 * ARCHITECTURE.md §7
 */

import UserRepository from '../repositories/userRepository.js';
import { getDBName, TEST_DB_NAME } from '../db/database.js';
import { validateRegistration, validateLogin, normalizeEmail } from '../utils/validation.js';

// ---------------------------------------------------------------------------
// Параметры PBKDF2
// ---------------------------------------------------------------------------

const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTE_LENGTH = 16;
const KEY_BYTE_LENGTH = 32;
const ALGORITHM = 'SHA-256';

// Ключи localStorage для сессий
const SESSION_KEY = 'reference-archive-session';
const TEST_SESSION_KEY = 'reference-archive-test-session';

/**
 * Возвращает ключ localStorage в зависимости от текущей БД.
 * production DB → SESSION_KEY; test DB → TEST_SESSION_KEY.
 */
function getEffectiveSessionKey() {
  return getDBName() === TEST_DB_NAME ? TEST_SESSION_KEY : SESSION_KEY;
}

// ---------------------------------------------------------------------------
// Утилиты кодирования
// ---------------------------------------------------------------------------

/**
 * Преобразует ArrayBuffer в hex-строку.
 * @param {ArrayBuffer} buffer
 * @returns {string}
 */
function bufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Преобразует hex-строку в ArrayBuffer.
 * @param {string} hex
 * @returns {ArrayBuffer}
 */
function hexToBuffer(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes.buffer;
}

// ---------------------------------------------------------------------------
// Побайтовое сравнение хешей (timing-safe)
// ---------------------------------------------------------------------------

/**
 * Сравнение двух hex-строк за одинаковое время.
 * Накопливает XOR-различия без досрочного выхода.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function constantTimeCompare(a, b) {
  if (a.length !== b.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return diff === 0;
}

// ---------------------------------------------------------------------------
// Хеширование пароля
// ---------------------------------------------------------------------------

/**
 * Генерирует случайную соль.
 * @returns {string} hex-строка соли
 */
function generateSalt() {
  const salt = new Uint8Array(SALT_BYTE_LENGTH);
  crypto.getRandomValues(salt);
  return bufferToHex(salt);
}

/**
 * Хеширует пароль через PBKDF2.
 * @param {string} password
 * @param {string} saltHex — hex-строка соли
 * @returns {Promise<string>} hex-строка хеша
 */
async function hashPassword(password, saltHex) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  const saltBuffer = hexToBuffer(saltHex);

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: ALGORITHM,
    },
    keyMaterial,
    KEY_BYTE_LENGTH * 8, // биты
  );

  return bufferToHex(derivedBits);
}

// ---------------------------------------------------------------------------
// Безопасные данные пользователя
// ---------------------------------------------------------------------------

/**
 * Извлекает из записи пользователя только открытые поля.
 * Убирает passwordHash и salt.
 * @param {Object} userRecord
 * @returns {Object}
 */
function sanitizeUser(userRecord) {
  const { passwordHash: _, salt: __, ...safeUser } = userRecord;
  return safeUser;
}

// ---------------------------------------------------------------------------
// Сессия (localStorage) — ключ выбирается по текущей БД
// ---------------------------------------------------------------------------

/**
 * Сохраняет userId в localStorage (ключ соответствует текущей БД).
 * @param {string} userId
 */
function saveSession(userId) {
  localStorage.setItem(getEffectiveSessionKey(), userId);
}

/**
 * Получает userId из localStorage (ключ соответствует текущей БД).
 * @returns {string|null}
 */
function getSessionUserId() {
  return localStorage.getItem(getEffectiveSessionKey());
}

/**
 * Очищает сессию из localStorage (ключ соответствует текущей БД).
 */
function clearSession() {
  localStorage.removeItem(getEffectiveSessionKey());
}

// ---------------------------------------------------------------------------
// Регистрация
// ---------------------------------------------------------------------------

/**
 * Регистрация нового пользователя.
 * @param {Object} params
 * @param {string} params.name
 * @param {string} params.email
 * @param {string} params.password
 * @returns {Promise<{ id: string, name: string, email: string, createdAt: string }>}
 * @throws {Error} при валидации, дубликате email или другой ошибке
 */
export async function register({ name, email, password }) {
  // 1. Валидация
  const validation = validateRegistration({ name, email, password });
  if (!validation.valid) {
    throw new Error(validation.errors.join('; '));
  }

  // 2. Нормализация email
  const normalizedEmail = normalizeEmail(email);

  // 3. Проверка уникальности email
  const existingUser = await UserRepository.getByEmail(normalizedEmail);
  if (existingUser) {
    throw new Error('Пользователь с таким email уже существует');
  }

  // 4. Генерация соли
  const salt = generateSalt();

  // 5. Хеширование пароля
  const passwordHash = await hashPassword(password, salt);

  // 6. Создание пользователя
  // Примечание: гонка между проверкой уникальности и добавлением
  // защищена уникальным индексом email в IndexedDB.
  // UserRepository.create использует add(), а не put(), поэтому
  // при параллельной регистрации выбросится ошибка.
  const userId = await UserRepository.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  });

  // 7. Возвращаем безопасные данные (без passwordHash и salt)
  return sanitizeUser({ id: userId, name: name.trim(), email: normalizedEmail, createdAt: new Date().toISOString(), passwordHash, salt });
}

// ---------------------------------------------------------------------------
// Вход
// ---------------------------------------------------------------------------

/**
 * Вход в аккаунт по email и паролю.
 * @param {Object} params
 * @param {string} params.email
 * @param {string} params.password
 * @returns {Promise<{ id: string, name: string, email: string, createdAt: string }>}
 * @throws {Error} «Неверный email или пароль»
 */
export async function login({ email, password }) {
  // 1. Валидация
  const validation = validateLogin({ email, password });
  if (!validation.valid) {
    throw new Error(validation.errors.join('; '));
  }

  // 2. Нормализация email
  const normalizedEmail = normalizeEmail(email);

  // 3. Поиск пользователя
  const user = await UserRepository.getByEmail(normalizedEmail);
  if (!user) {
    throw new Error('Неверный email или пароль');
  }

  // 4. Проверка пароля через PBKDF2
  const computedHash = await hashPassword(password, user.salt);

  // 5. Побайтовое сравнение
  if (!constantTimeCompare(computedHash, user.passwordHash)) {
    throw new Error('Неверный email или пароль');
  }

  // 6. Сохранение сессии
  saveSession(user.id);

  // 7. Возврат безопасных данных
  return sanitizeUser(user);
}

// ---------------------------------------------------------------------------
// Восстановление сессии
// ---------------------------------------------------------------------------

/**
 * Восстанавливает сессию из localStorage.
 * @returns {Promise<Object|null>} безопасный объект пользователя или null
 * @throws {Error} при ошибке IndexedDB (не перенаправлять!)
 */
export async function restoreSession() {
  const userId = getSessionUserId();
  if (!userId) {
    return null;
  }

  const user = await UserRepository.getById(userId);
  if (!user) {
    // Пользователь удалён — очищаем невалидную сессию
    clearSession();
    return null;
  }

  return sanitizeUser(user);
}

// ---------------------------------------------------------------------------
// Выход
// ---------------------------------------------------------------------------

/**
 * Завершает текущую сессию.
 */
export function logout() {
  clearSession();
}

// ---------------------------------------------------------------------------
// Экспорт констант (для тестов)
// ---------------------------------------------------------------------------

export { PBKDF2_ITERATIONS, SALT_BYTE_LENGTH, KEY_BYTE_LENGTH };
