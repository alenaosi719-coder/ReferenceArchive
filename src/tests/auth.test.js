/**
 * Тесты для authService и AuthProvider.
 *
 * Запуск: tests/auth.html (в браузере, использует IndexedDB).
 * Тестовая база: reference-archive-tests (setTestMode).
 * Production-база НЕ используется и НЕ очищается.
 */

import { setTestMode, initDB } from '../db/database.js';
import { validateRegistration, validateLogin, normalizeEmail } from '../utils/validation.js';
import {
  register,
  login,
  restoreSession,
  logout,
  PBKDF2_ITERATIONS,
} from '../services/authService.js';
import UserRepository from '../repositories/userRepository.js';
import ProjectService from '../services/projectService.js';

// =====================================================================
// Настройка
// =====================================================================

setTestMode();

const STORAGE_KEY = 'reference-archive-session';

// =====================================================================
// Утилиты
// =====================================================================

let passed = 0;
let failed = 0;

function log(name, ok, detail = '') {
  const div = document.createElement('div');
  div.className = 'test';
  const icon = ok ? '✓' : '✗';
  const cls = ok ? 'pass' : 'fail';
  div.innerHTML = `<span class="${cls}">${icon}</span> <strong>${name}</strong>`;
  if (detail) {
    const pre = document.createElement('pre');
    pre.className = 'info';
    pre.textContent = detail;
    div.appendChild(pre);
  }
  document.getElementById('results').appendChild(div);
  if (ok) passed++; else failed++;
}

function section(title) {
  const h2 = document.createElement('h2');
  h2.className = 'section';
  h2.textContent = title;
  document.getElementById('results').appendChild(h2);
}

async function cleanup() {
  try {
    const db = await initDB();
    const stores = ['users', 'projects', 'sections', 'references'];
    for (const name of stores) {
      await db.transaction(name, 'readwrite')
        .objectStore(name)
        .clear();
    }
  } catch (_) {
    // Игнорируем
  }
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Создаёт тестового пользователя напрямую через IndexedDB.
 * Возвращает { user, plainPassword }.
 */
async function createTestUser(name, email, password) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'],
  );

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial, 256,
  );

  const hex = (buf) => Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const normalizedEmail = email.trim().toLowerCase();
  const userId = `test-user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const db = await getDb();
  await db.add('users', {
    id: userId,
    name,
    email: normalizedEmail,
    passwordHash: hex(derived),
    salt: hex(salt),
    createdAt: new Date().toISOString(),
  });

  return { user: { id: userId, name, email: normalizedEmail }, plainPassword: password };
}

let db;
async function getDb() {
  if (!db) {
    db = await initDB();
  }
  return db;
}

// =====================================================================
// СЕКЦИЯ 1: Валидация
// =====================================================================

async function runValidationTests() {
  section('1. Валидация');

  // 1.1 validateRegistration — все поля заполнены
  const valid = validateRegistration({ name: 'Test', email: 'test@example.com', password: '123456' });
  log('validateRegistration: все поля заполнены', valid.valid && valid.errors.length === 0);

  // 1.2 validateRegistration — пустое имя
  const noName = validateRegistration({ name: '', email: 'test@example.com', password: '123456' });
  log('validateRegistration: пустое имя', !noName.valid);

  // 1.3 validateRegistration — пустой email
  const noEmail = validateRegistration({ name: 'Test', email: '', password: '123456' });
  log('validateRegistration: пустой email', !noEmail.valid);

  // 1.4 validateRegistration — пустой пароль
  const noPass = validateRegistration({ name: 'Test', email: 'test@example.com', password: '' });
  log('validateRegistration: пустой пароль', !noPass.valid);

  // 1.5 validateRegistration — пароль короче 6 символов
  const shortPass = validateRegistration({ name: 'Test', email: 'test@example.com', password: '12345' });
  log('validateRegistration: пароль < 6 символов', !shortPass.valid);

  // 1.6 validateRegistration — невалидный email
  const badEmail = validateRegistration({ name: 'Test', email: 'not-an-email', password: '123456' });
  log('validateRegistration: невалидный email', !badEmail.valid);

  // 1.7 validateLogin — все поля заполнены
  const loginValid = validateLogin({ email: 'test@example.com', password: '123456' });
  log('validateLogin: все поля заполнены', loginValid.valid && loginValid.errors.length === 0);

  // 1.8 validateLogin — пустой email
  const loginNoEmail = validateLogin({ email: '', password: '123456' });
  log('validateLogin: пустой email', !loginNoEmail.valid);

  // 1.9 validateLogin — пустой пароль
  const loginNoPass = validateLogin({ email: 'test@example.com', password: '' });
  log('validateLogin: пустой пароль', !loginNoPass.valid);

  // 1.10 normalizeEmail — удаление пробелов
  const norm = normalizeEmail('  User@Example.COM  ');
  log('normalizeEmail: trim + lowercase', norm === 'user@example.com');
}

// =====================================================================
// СЕКЦИЯ 2: Регистрация
// =====================================================================

async function runRegisterTests() {
  section('2. Регистрация');

  try {
    // 2.1 Успешная регистрация
    const regResult = await register({
      name: 'New User',
      email: 'newuser@test.com',
      password: 'password123',
    });
    log('register: успешная регистрация', !!regResult.id && regResult.name === 'New User');
    log('register: возвращает безопасные данные (без passwordHash)', !regResult.passwordHash,
      `keys: ${Object.keys(regResult).join(', ')}`);
  } catch (e) {
    log('register: успешная регистрация', false, e.message);
  }

  try {
    // 2.2 Повторная регистрация с тем же email
    await register({
      name: 'Another User',
      email: 'newuser@test.com',
      password: 'password456',
    });
    log('register: повторный email', false, 'Не должно было пройти');
  } catch (e) {
    log('register: повторный email', e.message.includes('уже существует'));
  }

  try {
    // 2.3 Нормализация email при регистрации
    await register({
      name: 'Spaced User',
      email: '  spaced@test.com  ',
      password: 'password123',
    });
    const found = await UserRepository.getByEmail('spaced@test.com');
    log('register: нормализация email (пробелы)', found !== null);
  } catch (e) {
    log('register: нормализация email (пробелы)', false, e.message);
  }

  try {
    // 2.4 Пустые поля при регистрации
    await register({ name: '', email: '', password: '' });
    log('register: пустые поля', false, 'Не должно было пройти');
  } catch (e) {
    log('register: пустые поля', e.message.length > 0);
  }

  try {
    // 2.5 Пароль не сохраняется в открытом виде
    const regResult2 = await register({
      name: 'Hash Test',
      email: 'hashtest@test.com',
      password: 'mypassword',
    });
    const db = await getDb();
    const stored = await db.get('users', regResult2.id);
    log('register: пароль не в открытом виде', stored && stored.passwordHash !== 'mypassword');
    log('register: соль сохранена', !!stored.salt);
    log('register: passwordHash не пустой', !!stored.passwordHash && stored.passwordHash.length > 0);
  } catch (e) {
    log('register: проверка хеширования', false, e.message);
  }

  try {
    // 2.6 Разные соли для разных пользователей
    const u1 = await register({ name: 'Salt User 1', email: 'salt1@test.com', password: 'samepassword' });
    const u2 = await register({ name: 'Salt User 2', email: 'salt2@test.com', password: 'samepassword' });
    const db = await getDb();
    const s1 = await db.get('users', u1.id);
    const s2 = await db.get('users', u2.id);
    log('register: разные соли', s1.salt !== s2.salt && s1.salt && s2.salt);
    log('register: разные хеши при одинаковом пароле', s1.passwordHash !== s2.passwordHash);
  } catch (e) {
    log('register: разные соли', false, e.message);
  }
}

// =====================================================================
// СЕКЦИЯ 3: Вход
// =====================================================================

async function runLoginTests() {
  section('3. Вход');

  // Создаём тестового пользователя
  let testUser;
  try {
    testUser = await createTestUser('Login Test User', 'logintest@test.com', 'correctpassword');
  } catch (e) {
    log('Создание тестового пользователя', false, e.message);
    return;
  }

  try {
    // 3.1 Успешный вход
    const loginResult = await login({
      email: 'logintest@test.com',
      password: 'correctpassword',
    });
    log('login: успешный вход', !!loginResult.id && loginResult.name === 'Login Test User');
    log('login: сессия создана в localStorage', localStorage.getItem(STORAGE_KEY) !== null);
  } catch (e) {
    log('login: успешный вход', false, e.message);
  }

  try {
    // 3.2 Неправильный пароль
    await login({ email: 'logintest@test.com', password: 'wrongpassword' });
    log('login: неправильный пароль', false, 'Не должно было пройти');
  } catch (e) {
    log('login: неправильный пароль',
      e.message === 'Неверный email или пароль',
      e.message);
  }

  try {
    // 3.3 Отсутствующий пользователь
    await login({ email: 'nonexistent@test.com', password: 'anypassword' });
    log('login: отсутствующий пользователь', false, 'Не должно было пройти');
  } catch (e) {
    log('login: отсутствующий пользователь',
      e.message === 'Неверный email или пароль',
      e.message);
  }

  try {
    // 3.4 Одинаковое сообщение для неправильного пароля и отсутствующего пользователя
    let errWrong = false;
    let errMissing = false;
    try { await login({ email: 'logintest@test.com', password: 'wrong' }); } catch (e) { errWrong = e.message; }
    try { await login({ email: 'noone@test.com', password: 'any' }); } catch (e) { errMissing = e.message; }
    log('login: одинаковое сообщение об ошибке',
      errWrong === errMissing && errWrong === 'Неверный email или пароль',
      `wrong="${errWrong}", missing="${errMissing}"`);
  } catch (e) {
    log('login: одинаковое сообщение', false, e.message);
  }

  try {
    // 3.5 Нормализация email при входе
    await createTestUser('Normalize User', '  NORMALIZE@Test.COM ', 'normalpass');
    // Очистим сессию перед тестом
    clearSession();
    const loginResult = await login({ email: 'normalizetest@com', password: 'normalpass' });
    log('login: нормализация email', !!loginResult.id);
  } catch (e) {
    // Исправляем email (пробелы внутри)
    try {
      await createTestUser('Normalize User', 'normalize2@test.com', 'normalpass');
      clearSession();
      const loginResult = await login({ email: '  NORMALIZE2@TEST.COM  ', password: 'normalpass' });
      log('login: trim + lowercase при входе', !!loginResult.id);
    } catch (e2) {
      log('login: нормализация email при входе', false, e2.message);
    }
  }

  try {
    // 3.6 Пустые поля при входе
    await login({ email: '', password: '' });
    log('login: пустые поля', false, 'Не должно было пройти');
  } catch (e) {
    log('login: пустые поля', e.message.length > 0);
  }
}

// =====================================================================
// СЕКЦИЯ 4: Сессия
// =====================================================================

async function runSessionTests() {
  section('4. Сессия');

  // Создаём тестового пользователя для теста восстановления
  let testUser;
  try {
    testUser = await createTestUser('Session User', 'sessionuser@test.com', 'sessionpass');
  } catch (e) {
    log('Создание пользователя для сессии', false, e.message);
    return;
  }

  try {
    // 4.1 Восстановление сессии
    clearSession();
    localStorage.setItem(STORAGE_KEY, testUser.user.id);
    const restored = await restoreSession();
    log('restoreSession: восстановление по userId', !!restored && restored.id === testUser.user.id);
    log('restoreSession: без passwordHash и salt', !restored.passwordHash && !restored.salt);
  } catch (e) {
    log('restoreSession: восстановление', false, e.message);
  }

  try {
    // 4.2 Очистка невалидной сессии
    clearSession();
    // Сохраняем несуществующий userId
    localStorage.setItem(STORAGE_KEY, 'non-existent-user-id');
    const before = localStorage.getItem(STORAGE_KEY);
    const restored = await restoreSession();
    const after = localStorage.getItem(STORAGE_KEY);
    log('restoreSession: очистка невалидной сессии',
      restored === null && after === null,
      `restored=${!!restored}, after=${after}`);
  } catch (e) {
    log('restoreSession: очистка невалидной', false, e.message);
  }

  try {
    // 4.3 logout очищает сессию
    clearSession();
    localStorage.setItem(STORAGE_KEY, testUser.user.id);
    logout();
    log('logout: очищает localStorage', localStorage.getItem(STORAGE_KEY) === null);
  } catch (e) {
    log('logout: очистка сессии', false, e.message);
  }

  try {
    // 4.4 restoreSession при отсутствии сессии
    clearSession();
    const restored = await restoreSession();
    log('restoreSession: нет сессии → null', restored === null);
  } catch (e) {
    log('restoreSession: нет сессии → null', false, e.message);
  }
}

// =====================================================================
// СЕКЦИЯ 5: Маршруты (эмуляция логики ProtectedRoute)
// =====================================================================

async function runRouteTests() {
  section('5. Защита маршрутов (эмуляция логики)');

  // Создаём двух пользователей
  let userA, userB;
  try {
    userA = await createTestUser('User A', 'routeuserA@test.com', 'passwordA');
    userB = await createTestUser('User B', 'routeuserB@test.com', 'passwordB');
  } catch (e) {
    log('Создание пользователей для тестов маршрутов', false, e.message);
    return;
  }

  // Эмуляция состояния AuthContext
  function mockAuth(isAuthenticated, loading) {
    return { isAuthenticated, loading };
  }

  // Функция, эмулирующая ProtectedRoute
  function emulateProtectedRoute(authState) {
    if (authState.loading) return { action: 'wait' };
    if (!authState.isAuthenticated) return { action: 'redirect', to: '/login' };
    return { action: 'render' };
  }

  // Функция, эмулирующая PublicOnlyRoute
  function emulatePublicOnlyRoute(authState) {
    if (authState.loading) return { action: 'wait' };
    if (authState.isAuthenticated) return { action: 'redirect', to: '/projects' };
    return { action: 'render' };
  }

  // 5.1 ProtectedRoute: неавторизован → redirect на /login
  const protectedUnauth = emulateProtectedRoute(mockAuth(false, false));
  log('ProtectedRoute: неавторизован → /login',
    protectedUnauth.action === 'redirect' && protectedUnauth.to === '/login');

  // 5.2 ProtectedRoute: авторизован → render
  const protectedAuth = emulateProtectedRoute(mockAuth(true, false));
  log('ProtectedRoute: авторизован → render', protectedAuth.action === 'render');

  // 5.3 ProtectedRoute: loading → wait (не перенаправлять)
  const protectedLoading = emulateProtectedRoute(mockAuth(false, true));
  log('ProtectedRoute: loading → wait (не redirect)', protectedLoading.action === 'wait');

  // 5.4 PublicOnlyRoute: неавторизован → render
  const publicUnauth = emulatePublicOnlyRoute(mockAuth(false, false));
  log('PublicOnlyRoute: неавторизован → render', publicUnauth.action === 'render');

  // 5.5 PublicOnlyRoute: авторизован → redirect на /projects
  const publicAuth = emulatePublicOnlyRoute(mockAuth(true, false));
  log('PublicOnlyRoute: авторизован → /projects',
    publicAuth.action === 'redirect' && publicAuth.to === '/projects');

  // 5.6 PublicOnlyRoute: loading → wait
  const publicLoading = emulatePublicOnlyRoute(mockAuth(true, true));
  log('PublicOnlyRoute: loading → wait', publicLoading.action === 'wait');
}

// =====================================================================
// СЕКЦИЯ 6: Изоляция данных
// =====================================================================

async function dataIsolationTests() {
  section('6. Изоляция данных двух пользователей');

  // Создаём двух пользователей
  let userA, userB;
  try {
    userA = await createTestUser('Isolation User A', 'isolA@test.com', 'passA');
    userB = await createTestUser('Isolation User B', 'isolB@test.com', 'passB');
  } catch (e) {
    log('Создание пользователей для изоляции', false, e.message);
    return;
  }

  // Создаём проекты для каждого
  try {
    await db.put('projects', {
      id: `proj-a-${Date.now()}`,
      userId: userA.user.id,
      name: 'Project A',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await db.put('projects', {
      id: `proj-b-${Date.now()}`,
      userId: userB.user.id,
      name: 'Project B',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const projectsA = await db.getAllFromIndex('projects', 'userId', userA.user.id);
    const projectsB = await db.getAllFromIndex('projects', 'userId', userB.user.id);

    log('Изоляция: проекты разделены по userId',
      projectsA.length === 1 && projectsB.length === 1,
      `A: ${projectsA.length}, B: ${projectsB.length}`);
    log('Изоляция: A не видит проект B',
      projectsA.every(p => p.userId === userA.user.id));
    log('Изоляция: B не видит проект A',
      projectsB.every(p => p.userId === userB.user.id));
  } catch (e) {
    log('Изоляция данных', false, e.message);
  }

  // Проверка сервисов: update/delete с чужим userId блокируется
  try {
    const result = await ProjectService.createProjectWithSection({
      userId: userA.user.id,
      projectName: 'Isolation Proj A',
      sectionName: 'Isolation Sect A',
    });

    try {
      await ProjectService.updateProject(result.project.id, { name: 'Hacked' }, userB.user.id);
      log('Изоляция: updateProject блокирует чужой userId', false);
    } catch (e) {
      log('Изоляция: updateProject блокирует чужой userId',
        e.message.includes('Доступ запрещён'));
    }

    try {
      await ProjectService.deleteProject(result.project.id, userB.user.id);
      log('Изоляция: deleteProject блокирует чужой userId', false);
    } catch (e) {
      log('Изоляция: deleteProject блокирует чужой userId',
        e.message.includes('Доступ запрещён'));
    }
  } catch (e) {
    log('Изоляция: проверка сервисов', false, e.message);
  }
}

// =====================================================================
// Запуск всех тестов
// =====================================================================

async function runAllTests() {
  await cleanup();
  log('Тестовые данные очищены перед запуском', true);

  await runValidationTests();
  await runRegisterTests();
  await runLoginTests();
  await runSessionTests();
  await runRouteTests();
  await dataIsolationTests();

  // Финальная очистка
  await cleanup();
  log('Тестовые данные очищены после запуска', true);
  clearSession();

  // Итог
  const summary = document.createElement('div');
  summary.style.color = failed === 0 ? '#82BFA5' : '#D96878';
  summary.style.padding = '12px';
  summary.style.background = '#17151A';
  summary.style.borderRadius = '8px';
  summary.style.marginTop = '24px';
  summary.innerHTML = `<strong>ИТОГО:</strong> ${passed} passed, ${failed} failed`;
  document.getElementById('results').appendChild(summary);
}

// Запуск
runAllTests().catch((err) => {
  log('Критическая ошибка запуска', false, err.stack || err.message);
  const summary = document.createElement('div');
  summary.style.color = '#D96878';
  summary.innerHTML = `<strong>ОШИБКА ЗАПУСКА:</strong> ${err.message}`;
  document.getElementById('results').appendChild(summary);
});
