/**
 * Проверка настоящей IndexedDB (без репозиториев, напрямую через idb).
 * Запуск: node tests/integration/realIndexedDB2.test.js
 *
 * Проверяет:
 * - Создание БД и object stores
 * - Сохранение Blob и imageType
 * - Чтение по индексам
 * - Ownership фильтрация
 * - Тестовая БД (не production)
 */

import 'fake-indexeddb/auto';

import { openDB } from 'idb';
import { getDBName, setTestMode } from '../../src/db/database.js';

setTestMode();

console.log('🧪 Тестовая БД:', getDBName());

let passed = 0, failed = 0;

function log(msg) { console.log(msg); }

function assert(cond, msg) {
  if (cond) { passed++; log(`  ✅ ${msg}`); }
  else { failed++; log(`  ❌ ${msg}`); }
}

function assertThrows(fn, expectedSubstr, msg) {
  try { fn(); log(`  ❌ ${msg} — ожидались ошибки`); failed++; }
  catch (e) {
    if (e.message.includes(expectedSubstr)) { passed++; log(`  ✅ ${msg} → "${e.message}"`); }
    else { failed++; log(`  ❌ ${msg} — "${e.message}" вместо "${expectedSubstr}"`); }
  }
}

// ── Helpers ──────────────────────────────────────────────────────

function makeBlob(type) {
  return new Blob(['\xFF\xD8\xFF'], { type: type || 'image/jpeg' });
}

async function clearAllStores(db) {
  const stores = ['users', 'projects', 'sections', 'references'];
  const tx = db.transaction(stores, 'readwrite');
  for (const name of stores) {
    await tx.objectStore(name).clear();
  }
  await tx.done;
}

// ── Очистка тестовой БД ────────────────────────────────────────

// Сначала инициализируем БД с upgrade callback (создаёт stores)
const initDB = async () => {
  return openDB(getDBName(), 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('users')) {
        const userStore = db.createObjectStore('users', { keyPath: 'id' });
        userStore.createIndex('email', 'email', { unique: true });
      }
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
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
    },
  });
};

const initDb = await initDB();
await clearAllStores(initDb);
initDb.close();
log('🧹 Очистка тестовой БД завершена');

// ═══════════════════════════════════════════════════════════════
// ТЕСТЫ
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тесты настоящей IndexedDB (напрямую через idb)');
log('═══════════════════════════════════════════');

const testUserId = 'test-user-idb-1';
const otherUserId = 'other-user-idb-1';
const projectId = 'proj-idb-1';
const sectionId = 'sec-idb-1';

// ── Тест 1: Создание проекта и раздела ──────────────────────────

log('');
log('📁 Тест 1: Создание проекта и раздела');

const now = new Date().toISOString();

const project = {
  id: projectId,
  userId: testUserId,
  name: 'IDB Test Project',
  createdAt: now,
  updatedAt: now,
};

const section = {
  id: sectionId,
  projectId: projectId,
  userId: testUserId,
  name: 'IDB Test Section',
  createdAt: now,
  updatedAt: now,
};

const otherProject = {
  id: 'proj-other-idb-1',
  userId: otherUserId,
  name: 'Other Project',
  createdAt: now,
  updatedAt: now,
};

const otherSection = {
  id: 'sec-other-idb-1',
  projectId: otherProject.id,
  userId: otherUserId,
  name: 'Other Section',
  createdAt: now,
  updatedAt: now,
};

try {
  const d1 = await openDB(getDBName(), 1);
  await d1.put('projects', project);
  await d1.put('sections', section);
  await d1.put('projects', otherProject);
  await d1.put('sections', otherSection);
  await d1.close();
  log('  ✅ Проекты и разделы сохранены');
} catch (e) {
  log(`  ❌ Ошибка сохранения: ${e.message}`);
}

// ── Тест 2: Создание референса с Blob ──────────────────────────

log('');
log('📝 Тест 2: Создание референса с Blob');

const refId1 = crypto.randomUUID();
const refBlob = new Blob(['\xFF\xD8\xFF\xE0'], { type: 'image/jpeg' });

try {
  const d2 = await openDB(getDBName(), 1);
  await d2.put('references', {
    id: refId1,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'IDB Reference 1',
    imageBlob: refBlob,
    imageType: 'image/jpeg',
    note: 'Note from IDB test',
    sourceUrl: 'https://idb-test.com',
    palette: [],
    createdAt: now,
    updatedAt: now,
  });
  await d2.close();
  log('  ✅ Референс сохранён');
} catch (e) {
  log(`  ❌ Ошибка сохранения референса: ${e.message}`);
}

// ── Тест 3: Проверка Blob и imageType в БД ─────────────────────

log('');
log('📝 Тест 3: Проверка Blob и imageType в БД');

try {
  const d3 = await openDB(getDBName(), 1);
  const stored = await d3.get('references', refId1);
  await d3.close();

  assert(stored !== undefined, 'Референс найден');
  assert(stored.imageBlob instanceof Blob, 'imageBlob — Blob');
  assert(stored.imageType === 'image/jpeg', 'imageType = image/jpeg');
  assert(stored.title === 'IDB Reference 1', 'title совпадает');
  assert(stored.note === 'Note from IDB test', 'note сохранён');
  assert(stored.sourceUrl === 'https://idb-test.com', 'sourceUrl сохранён');
  assert(stored.userId === testUserId, 'userId совпадает');
  assert(stored.projectId === projectId, 'projectId совпадает');
  assert(stored.sectionId === sectionId, 'sectionId совпадает');
  assert(stored.createdAt !== undefined, 'createdAt установлен');
  assert(stored.updatedAt !== undefined, 'updatedAt установлен');
  assert(stored.palette.length === 0, 'palette = []');

  // Проверяем, что Blob не перекодирован
  assert(stored.imageBlob.size === refBlob.size, `Blob не перекодирован (размер ${refBlob.size} = ${refBlob.size})`);

} catch (e) {
  log(`  ❌ Проверка Blob: ${e.message}`);
}

// ── Тест 4: Создание второго референса и чужого ─────────────────

log('');
log('📝 Тест 4: Создание второго референса и чужого');

try {
  const d4 = await openDB(getDBName(), 1);
  await d4.put('references', {
    id: crypto.randomUUID(),
    projectId,
    sectionId,
    userId: testUserId,
    title: 'IDB Reference 2',
    imageBlob: new Blob(['test'], { type: 'image/png' }),
    imageType: 'image/png',
    note: null,
    sourceUrl: null,
    palette: [],
    createdAt: now,
    updatedAt: now,
  });
  await d4.put('references', {
    id: crypto.randomUUID(),
    projectId: otherProject.id,
    sectionId: otherSection.id,
    userId: otherUserId,
    title: 'Other IDB Reference',
    imageBlob: new Blob(['x'], { type: 'image/webp' }),
    imageType: 'image/webp',
    note: null,
    sourceUrl: null,
    palette: [],
    createdAt: now,
    updatedAt: now,
  });
  await d4.close();
  log('  ✅ Созданы 2 дополнительных референса');
} catch (e) {
  log(`  ❌ Создание доп. референсов: ${e.message}`);
}

// ── Тест 5: Чтение по sectionId + ownership ────────────────────

log('');
log('📝 Тест 5: Чтение по sectionId + ownership');

try {
  const d5 = await openDB(getDBName(), 1);

  // Читаем все референсы в разделе
  const allInSection = await d5.getAllFromIndex('references', 'sectionId', sectionId);
  assert(allInSection.length === 2, `По sectionId → ${allInSection.length} референсов (expected 2)`);

  // Фильтруем по userId (ownership)
  const ownRefs = allInSection.filter(r => r.userId === testUserId);
  assert(ownRefs.length === 2, `Фильтр по userId → ${ownRefs.length} референсов`);

  // Проверяем, что imageType сохранился
  const jpgRef = allInSection.find(r => r.imageType === 'image/jpeg');
  assert(jpgRef !== undefined, 'JPEG референс найден');
  assert(jpgRef.imageBlob instanceof Blob, 'imageBlob — Blob');

  await d5.close();

} catch (e) {
  log(`  ❌ Чтение по sectionId: ${e.message}`);
}

// ── Тест 6: Чтение по projectId + ownership ────────────────────

log('');
log('📝 Тест 6: Чтение по projectId + ownership');

try {
  const d6 = await openDB(getDBName(), 1);

  const allInProject = await d6.getAllFromIndex('references', 'projectId', projectId);
  assert(allInProject.length === 2, `По projectId → ${allInProject.length} референсов`);

  const ownRefs = allInProject.filter(r => r.userId === testUserId);
  assert(ownRefs.length === 2, `Фильтр по userId → ${ownRefs.length} референсов`);

  await d6.close();

} catch (e) {
  log(`  ❌ Чтение по projectId: ${e.message}`);
}

// ── Тест 7: Ownership — чужие данные не видны ──────────────────

log('');
log('📝 Тест 7: Ownership — чужие данные не видны');

try {
  const d7 = await openDB(getDBName(), 1);

  const allInSection = await d7.getAllFromIndex('references', 'sectionId', sectionId);
  const otherRefs = allInSection.filter(r => r.userId === otherUserId);
  assert(otherRefs.length === 0, `Чужие референсы в разделе: ${otherRefs.length}`);

  await d7.close();

} catch (e) {
  log(`  ❌ Проверка ownership: ${e.message}`);
}

// ── Тест 8: ConstraintError на дубликат ────────────────────────

log('');
log('📝 Тест 8: ConstraintError на дубликат (add() вместо put())');

try {
  const newId = crypto.randomUUID();
  const d8 = await openDB(getDBName(), 1);

  // Сначала добавляем через add()
  await d8.add('references', {
    id: newId,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'Test Add',
    imageBlob: new Blob(['x'], { type: 'image/jpeg' }),
    imageType: 'image/jpeg',
    createdAt: now,
    updatedAt: now,
  });

  // Повторный add() должен бросить ConstraintError
  await d8.add('references', {
    id: newId,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'Duplicate',
    imageBlob: new Blob(['x'], { type: 'image/jpeg' }),
    imageType: 'image/jpeg',
    createdAt: now,
    updatedAt: now,
  });
  log('  ❌ Ожидалась ошибка ConstraintError');
  failed++;
  await d8.close();
} catch (e) {
  if (e.name === 'ConstraintError') {
    passed++;
    log(`  ✅ ConstraintError (не перезаписывает запись)`);
  } else {
    failed++;
    log(`  ❌ Ошибка "${e.name}" вместо "ConstraintError"`);
  }
}

// ── Тест 9: Обновление референса (put) ─────────────────────────

log('');
log('📝 Тест 9: Обновление референса (put)');

try {
  const newRefId = crypto.randomUUID();
  const d9 = await openDB(getDBName(), 1);

  // Сначала создаём
  await d9.put('references', {
    id: newRefId,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'Original Title',
    imageBlob: makeBlob('image/jpeg'),
    imageType: 'image/jpeg',
    note: null,
    sourceUrl: null,
    palette: [],
    createdAt: now,
    updatedAt: now,
  });

  // Обновляем
  await d9.put('references', {
    id: newRefId,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'Updated Title',
    imageBlob: makeBlob('image/png'),
    imageType: 'image/png',
    note: 'Updated note',
    sourceUrl: 'https://updated.com',
    palette: [{ id: 'c1', hex: '#FF0000', source: 'auto' }],
    createdAt: now,
    updatedAt: new Date().toISOString(),
  });

  // Проверяем
  const updated = await d9.get('references', newRefId);
  assert(updated.title === 'Updated Title', 'title обновлён');
  assert(updated.imageType === 'image/png', 'imageType обновлён');
  assert(updated.note === 'Updated note', 'note обновлён');
  assert(updated.palette.length === 1, 'palette обновлён');

  await d9.close();
  log('  ✅ Обновление прошло успешно');

} catch (e) {
  log(`  ❌ Обновление: ${e.message}`);
}

// ── Тест 10: Удаление референса ────────────────────────────────

log('');
log('📝 Тест 10: Удаление референса');

try {
  const delId = crypto.randomUUID();
  const d10 = await openDB(getDBName(), 1);

  // Создаём
  await d10.put('references', {
    id: delId,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'To Delete',
    imageBlob: makeBlob(),
    imageType: 'image/jpeg',
    note: null,
    sourceUrl: null,
    palette: [],
    createdAt: now,
    updatedAt: now,
  });

  // Проверяем, что есть
  const before = await d10.get('references', delId);
  assert(before !== undefined, 'Референс перед удалением найден');

  // Удаляем
  await d10.delete('references', delId);

  // Проверяем, что нет
  const after = await d10.get('references', delId);
  assert(after === undefined, 'Референс после удаления не найден');

  await d10.close();
  log('  ✅ Удаление прошло успешно');

} catch (e) {
  log(`  ❌ Удаление: ${e.message}`);
}

// ── Тест 11: Тестовая БД не production ─────────────────────────

log('');
log('📝 Тест 11: Тестовая БД ≠ production');

assert(getDBName() !== 'reference-archive', `getDBName() = "${getDBName()}" (не production)`);
assert(getDBName() === 'reference-archive-tests', `getDBName() = "${getDBName()}" (тестовая БД)`);

log('');
log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
log(`  ✅ пройдено: ${passed}`);
log(`  ❌ ошибок:   ${failed}`);
log(`  📊 всего:    ${passed + failed}`);
log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (failed === 0) {
  log('  🎉 Все тесты прошли!');
} else {
  log('  ⚠️  Некоторые тесты не прошли.');
}
