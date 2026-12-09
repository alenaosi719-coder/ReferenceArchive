import { openDB } from 'idb';

/**
 * Production база данных.
 * Не изменяется тестами.
 */
const PRODUCTION_DB_NAME = 'reference-archive';
const TEST_DB_NAME = 'reference-archive-tests';
const DB_VERSION = 2;

/**
 * Имя текущей базы данных.
 * По умолчанию production. Переключается в test при наличии ?test-db=1
 * в URL (первый раз) или флага test-db-enabled в sessionStorage (при последующих навигациях).
 *
 * Выход из test-mode: ?test-db=exit — независимо от sessionStorage-флага.
 */
let currentDBName = PRODUCTION_DB_NAME;

export function getDBName() {
  return currentDBName;
}

/**
 * Возвращает текущую версию базы данных.
 * Используется сервисами для открытия БД с актуальной версией.
 */
export function getDBVersion() {
  return DB_VERSION;
}

/**
 * Экспортируем имя тестовой БД для authService и cleanup.
 */
export { TEST_DB_NAME };

/**
 * Включает тестовый режим: все операции идут в тестовую базу.
 * НЕ вызывается напрямую — режим активируется через URL/query-параметр при загрузке модуля.
 * Сохраняется для тестовых файлов (auth.test.js и т.д.).
 */
export function setTestMode() {
  currentDBName = TEST_DB_NAME;
}

/**
 * Возвращает к production-режиму.
 * Сохраняется для тестовых файлов (auth.test.js и т.д.).
 */
export function setProductionMode() {
  currentDBName = PRODUCTION_DB_NAME;
}

// ---------------------------------------------------------------------------
// Автоопределение test-mode при загрузке модуля (до React)
// ---------------------------------------------------------------------------

if (typeof window !== 'undefined') {
  const params = new URLSearchParams(window.location.search);

  // Приоритет 1: выход из test-mode (вне зависимости от sessionStorage-флага)
  if (params.get('test-db') === 'exit') {
    sessionStorage.removeItem('test-db-enabled');
    localStorage.removeItem('reference-archive-test-session');
    currentDBName = PRODUCTION_DB_NAME;
    window.history.replaceState({}, '', window.location.pathname);
  }
  // Приоритет 2: включение test-mode
  else if (sessionStorage.getItem('test-db-enabled') === '1' || params.get('test-db') === '1') {
    if (params.get('test-db') === '1') {
      sessionStorage.setItem('test-db-enabled', '1');
    }
    currentDBName = TEST_DB_NAME;
  }
  // Иначе — production
}

/**
 * Инициализация IndexedDB с текущим именем базы.
 * Используется сервисами и репозиториями вместо прямого openDB().
 */
export async function initDB() {
  return openDB(currentDBName, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, tx) {
      if (!db.objectStoreNames.contains('users')) {
        const userStore = db.createObjectStore('users', { keyPath: 'id' });
        userStore.createIndex('email', 'email', { unique: true });
      }

      if (!db.objectStoreNames.contains('projects')) {
        const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
        projectStore.createIndex('userId', 'userId');
      }

      if (!db.objectStoreNames.contains('sections')) {
        const sectionStore = db.createObjectStore('sections', { keyPath: 'id' });
        sectionStore.createIndex('projectId', 'projectId');
        sectionStore.createIndex('userId', 'userId');
      }

      if (!db.objectStoreNames.contains('references')) {
        const refStore = db.createObjectStore('references', { keyPath: 'id' });
        refStore.createIndex('projectId', 'projectId');
        refStore.createIndex('sectionId', 'sectionId');
        refStore.createIndex('userId', 'userId');
      }

      // --- Миграция v1 → v2: добавление составного индекса ---
      if (oldVersion < 2 && newVersion >= 2) {
        const refStore = tx.objectStore('references');
        if (!refStore.indexNames.contains('sectionId_createdAt')) {
          refStore.createIndex('sectionId_createdAt', ['sectionId', 'createdAt'], { unique: false });
        }
      }
    },
  });
}
