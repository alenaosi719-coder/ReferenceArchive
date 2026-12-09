/**
 * Integration test — Auth flow & PBKDF2 benchmark.
 *
 * Запуск: tests/benchmark.html (через Vite dev server).
 *
 * НЕ использует AuthContext напрямую — проверяет низкоуровневые
 * механизмы (IndexedDB, localStorage, PBKDF2), которые используются
 * AuthService и AuthContext.
 *
 * Тестовая база: reference-archive-tests (setTestMode).
 * Production-база НЕ используется.
 */

// =====================================================================
// Инициализация тестового режима
// =====================================================================

import { setTestMode, initDB } from '../db/database.js';
import { normalizeEmail } from '../utils/validation.js';

setTestMode();

const STORAGE_KEY = 'reference-archive-session';
const results = document.getElementById('results');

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
    pre.textContent = detail;
    div.appendChild(pre);
  }
  results.appendChild(div);
  if (ok) passed++; else failed++;
}

// =====================================================================
// Утилиты
// =====================================================================

async function db() {
  return initDB();
}

function clearAll() {
  ['users', 'projects', 'sections', 'references'].forEach(async name => {
    const d = await db();
    await d.transaction(name, 'readwrite').objectStore(name).clear();
  });
  localStorage.clear();
}

// =====================================================================
// 1. PBKDF2 Benchmark в браузере
// =====================================================================

async function benchmarkPBKDF2() {
  const section = document.createElement('h2');
  section.textContent = '1. PBKDF2 Benchmark (Browser)';
  results.appendChild(section);

  const enc = new TextEncoder();
  const password = enc.encode('integration-test-password');
  const salt = new Uint8Array(16);

  const times = [];
  const runs = 5;

  for (let i = 0; i < runs; i++) {
    crypto.getRandomValues(salt);
    const key = await crypto.subtle.importKey(
      'raw', password, 'PBKDF2', false, ['deriveBits'],
    );

    const t0 = performance.now();
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer, iterations: 600000, hash: 'SHA-256' },
      key, 256,
    );
    const t1 = performance.now();

    times.push(t1 - t0);
  }

  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const min = Math.round(Math.min(...times));
  const max = Math.round(Math.max(...times));
  const avgRound = Math.round(avg);

  log(`PBKDF2 ${runs} runs`, true,
    `Min: ${min}ms | Max: ${max}ms | Avg: ${avgRound}ms`);

  // Проверка: время не превышает 10 секунд
  if (avgRound < 10000) {
    log('PBKDF2 выполнимо', true, `Avg ${avgRound}ms < 10000ms`);
  } else {
    log('PBKDF2 выполнимо', false, `Avg ${avgRound}ms >= 10000ms`);
  }
}

// =====================================================================
// 2. Проверка сессии (localStorage)
// =====================================================================

async function testSession() {
  const section = document.createElement('h2');
  section.textContent = '2. Сессия (localStorage)';
  results.appendChild(section);

  // 2.1 Создание сессии
  const testId = 'test-session-user-' + Math.random().toString(36).slice(2, 8);
  localStorage.setItem(STORAGE_KEY, testId);
  const stored = localStorage.getItem(STORAGE_KEY);
  log('session: userId сохранён', stored === testId, `stored="${stored}"`);

  // 2.2 Восстановление сессии
  const userId = localStorage.getItem(STORAGE_KEY);
  log('session: userId восстановлен', userId === testId);

  // 2.3 Очистка сессии
  localStorage.removeItem(STORAGE_KEY);
  log('session: после clear = null', localStorage.getItem(STORAGE_KEY) === null);
}

// =====================================================================
// 3. Проверка UserRepository.getByEmail через IndexedDB
// =====================================================================

async function testGetByEmail() {
  const section = document.createElement('h2');
  section.textContent = '3. getByEmail через IndexedDB';
  results.appendChild(section);

  const d = await db();

  // 3.1 Создание пользователя напрямую в IndexedDB
  const userId = 'test-byemail-user-' + Math.random().toString(36).slice(2, 8);
  const email = 'byemail@test.com';
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode('password123'), 'PBKDF2', false, ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer, iterations: 1000, hash: 'SHA-256' },
    key, 256,
  );
  const pwHash = Array.from(new Uint8Array(derived))
    .map(b => b.toString(16).padStart(2, '0')).join('');

  await d.add('users', {
    id: userId,
    name: 'ByEmail Test',
    email: email,
    passwordHash: Array.from(new Uint8Array(pwHash))
      .map(b => b.toString(16).padStart(2, '0')).join(''),
    salt: Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join(''),
    createdAt: new Date().toISOString(),
  });

  // 3.2 Поиск по email-индексу
  const found = await d.getFromIndex('users', 'email', email);
  log('getByEmail: пользователь найден по индексу', !!found && found.id === userId);

  // 3.3 Поиск по несуществующему email
  const notFound = await d.getFromIndex('users', 'email', 'nonexistent@test.com');
  log('getByEmail: несуществующий email = null', notFound === undefined || notFound === null);

  // 3.4 Нормализация email перед поиском
  const normalized = normalizeEmail('  BYEMAIL@TEST.COM  ');
  const foundNorm = await d.getFromIndex('users', 'email', normalized);
  log('getByEmail: нормализованный email = тот же пользователь',
    foundNorm && foundNorm.id === userId,
    `norm="${normalized}"`);
}

// =====================================================================
// 4. Проверка AuthContext logic (без React)
// =====================================================================

async function testAuthContextLogic() {
  const section = document.createElement('h2');
  section.textContent = '4. Логика AuthContext (без React)';
  results.appendChild(section);

  const d = await db();

  // 4.1 Создание пользователя
  const userId = 'test-authctx-user-' + Math.random().toString(36).slice(2, 8);
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode('password123'), 'PBKDF2', false, ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer, iterations: 1000, hash: 'SHA-256' },
    key, 256,
  );
  const pwHash = Array.from(new Uint8Array(derived))
    .map(b => b.toString(16).padStart(2, '0')).join('');

  await d.add('users', {
    id: userId,
    name: 'AuthContext Test',
    email: 'authctx@test.com',
    passwordHash: Array.from(new Uint8Array(pwHash))
      .map(b => b.toString(16).padStart(2, '0')).join(''),
    salt: Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join(''),
    createdAt: new Date().toISOString(),
  });

  // 4.2 Восстановление по userId (как делает AuthProvider)
  localStorage.setItem(STORAGE_KEY, userId);
  const sessionUserId = localStorage.getItem(STORAGE_KEY);
  const userRecord = await d.get('users', sessionUserId);

  // 4.3 sanitizeUser (убираем passwordHash и salt)
  const { passwordHash: _, salt: __, ...safeUser } = userRecord || {};

  log('AuthContext: пользователь найден по userId', !!userRecord);
  log('AuthContext: safeUser без passwordHash', !('passwordHash' in safeUser));
  log('AuthContext: safeUser без salt', !('salt' in safeUser));
  log('AuthContext: safeUser содержит id', !!safeUser.id);
  log('AuthContext: safeUser содержит name', safeUser.name === 'AuthContext Test');

  // 4.4 Проверка: если пользователя нет в БД — сессия невалидна
  localStorage.setItem(STORAGE_KEY, 'non-existent-id');
  const nullUser = await d.get('users', localStorage.getItem(STORAGE_KEY));
  log('AuthContext: невалидная сессия = null', nullUser === undefined || nullUser === null);
}

// =====================================================================
// 5. Проверка ProtectedRoute/PublicOnlyRoute логики
// =====================================================================

function testRouteLogic() {
  const section = document.createElement('h2');
  section.textContent = '5. Логика ProtectedRoute / PublicOnlyRoute';
  results.appendChild(section);

  // Эмуляция состояния AuthContext
  function mockAuth(isAuthenticated, loading) {
    return { isAuthenticated, loading };
  }

  // Эмуляция ProtectedRoute
  function emulateProtectedRoute(authState) {
    if (authState.loading) return { action: 'wait' };
    if (!authState.isAuthenticated) return { action: 'redirect', to: '/login' };
    return { action: 'render' };
  }

  // Эмуляция PublicOnlyRoute
  function emulatePublicOnlyRoute(authState) {
    if (authState.loading) return { action: 'wait' };
    if (authState.isAuthenticated) return { action: 'redirect', to: '/projects' };
    return { action: 'render' };
  }

  // 5.1 ProtectedRoute: неавторизован
  const r1 = emulateProtectedRoute(mockAuth(false, false));
  log('ProtectedRoute: неавторизован → redirect /login',
    r1.action === 'redirect' && r1.to === '/login');

  // 5.2 ProtectedRoute: авторизован
  const r2 = emulateProtectedRoute(mockAuth(true, false));
  log('ProtectedRoute: авторизован → render', r2.action === 'render');

  // 5.3 ProtectedRoute: loading
  const r3 = emulateProtectedRoute(mockAuth(false, true));
  log('ProtectedRoute: loading → wait', r3.action === 'wait');

  // 5.4 PublicOnlyRoute: неавторизован
  const r4 = emulatePublicOnlyRoute(mockAuth(false, false));
  log('PublicOnlyRoute: неавторизован → render', r4.action === 'render');

  // 5.5 PublicOnlyRoute: авторизован
  const r5 = emulatePublicOnlyRoute(mockAuth(true, false));
  log('PublicOnlyRoute: авторизован → redirect /projects',
    r5.action === 'redirect' && r5.to === '/projects');

  // 5.6 PublicOnlyRoute: loading
  const r6 = emulatePublicOnlyRoute(mockAuth(true, true));
  log('PublicOnlyRoute: loading → wait', r6.action === 'wait');
}

// =====================================================================
// Запуск
// =====================================================================

async function run() {
  await clearAll();

  await benchmarkPBKDF2();
  await testSession();
  await testGetByEmail();
  await testAuthContextLogic();
  testRouteLogic();

  await clearAll();

  // Итог
  const summary = document.createElement('div');
  summary.style.padding = '12px';
  summary.style.background = '#17151A';
  summary.style.borderRadius = '8px';
  summary.style.marginTop = '24px';
  summary.style.color = failed === 0 ? '#82BFA5' : '#D96878';
  summary.innerHTML = `<strong>ИТОГО:</strong> ${passed} passed, ${failed} failed`;
  results.appendChild(summary);
}

run().catch(err => {
  log('CRITICAL', false, err.stack || err.message);
  const summary = document.createElement('div');
  summary.style.color = '#D96878';
  summary.innerHTML = `<strong>ERROR:</strong> ${err.message}`;
  results.appendChild(summary);
});
