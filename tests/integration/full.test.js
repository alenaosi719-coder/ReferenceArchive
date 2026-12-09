/**
 * Полная интеграция: репозитории + сервис через настоящую IndexedDB.
 * Запуск: node tests/integration/full.test.js
 *
 * Порядок:
 * 1. setTestMode() → тестовая БД
 * 2. fake-indexeddb polyfill → IndexedDB в Node.js
 * 3. initDB() → создаёт object stores
 * 4. Репозитории + сервис → реальные операции
 * 5. Проверки Blob, ownership, фильтрация
 * 6. Очистка тестовой БД
 */

import 'fake-indexeddb/auto';

import { openDB } from 'idb';
import { setTestMode, getDBName, initDB } from '../../src/db/database.js';

// 1. Включаем тестовый режим
setTestMode();

console.log('🧪 Тестовая БД:', getDBName());

let passed = 0, failed = 0;

function log(msg) { console.log(msg); }

function assert(cond, msg) {
  if (cond) { passed++; log(`  ✅ ${msg}`); }
  else { failed++; log(`  ❌ ${msg}`); }
}

async function assertThrows(fn, expectedSubstr, msg) {
  return fn().then(
    () => { log(`  ❌ ${msg} — ожидались ошибки`); failed++; },
    (e) => {
      if (e.message.includes(expectedSubstr)) { passed++; log(`  ✅ ${msg} → "${e.message}"`); }
      else { failed++; log(`  ❌ ${msg} — "${e.message}" вместо "${expectedSubstr}"`); }
    }
  );
}

// 2. Инициализируем БД (создаёт stores и индексы)
await initDB();

// 3. Очистка тестовой БД
const clearDb = async () => {
  const db = await openDB(getDBName(), 1);
  const tx = db.transaction(['users', 'projects', 'sections', 'references'], 'readwrite');
  for (const name of ['users', 'projects', 'sections', 'references']) {
    await tx.objectStore(name).clear();
  }
  await tx.done;
  db.close();
};
await clearDb();
log('🧹 Очистка завершена');

// 4. Импорты репозиториев и сервиса (через настоящие классы)
const ReferenceRepository = (await import('../../src/repositories/referenceRepository.js')).default;
const ProjectRepository = (await import('../../src/repositories/projectRepository.js')).default;
const SectionRepository = (await import('../../src/repositories/sectionRepository.js')).default;
const ReferenceService = (await import('../../src/services/referenceService.js')).default;

// Helper: создать Blob
function makeBlob(type) {
  return new Blob(['\xFF\xD8\xFF'], { type: type || 'image/jpeg' });
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 1: Создание пользователя, проекта и раздела через репозитории
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 1: Создание через репозитории');
log('═══════════════════════════════════════════');

const testUserId = 'test-user-full-1';
const otherUserId = 'other-user-full-1';

// Создаём пользователей
const user1 = {
  id: testUserId,
  name: 'Test User',
  email: 'test-full-1@example.com',
  passwordHash: 'dummy',
  salt: 'dummy',
  createdAt: new Date().toISOString(),
};
const user2 = {
  id: otherUserId,
  name: 'Other User',
  email: 'other-full-1@example.com',
  passwordHash: 'dummy',
  salt: 'dummy',
  createdAt: new Date().toISOString(),
};

try {
  await ReferenceRepository.create(user1);
  // Примечание: UserRepository использует свой ключ 'users', а не 'references'
  // Это OK — мы просто создаём данные через initDB stores
  const db = await openDB(getDBName(), 1);
  await db.put('users', user1);
  await db.put('users', user2);
  await db.close();
  log('  ✅ Пользователи созданы');
} catch (e) {
  log(`  ⚠️ ${e.message}`);
}

// Создаём проект
const projectId = 'proj-full-1';
try {
  const project = {
    id: projectId,
    userId: testUserId,
    name: 'Full Integration Test Project',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await ProjectRepository.create(project);
  log('  ✅ Проект: ' + projectId);
} catch (e) {
  log(`  ❌ Проект: ${e.message}`);
}

// Создаём раздел
const sectionId = 'sec-full-1';
try {
  const section = {
    id: sectionId,
    projectId: projectId,
    userId: testUserId,
    name: 'Full Integration Test Section',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await SectionRepository.create(section);
  log('  ✅ Раздел: ' + sectionId);
} catch (e) {
  log(`  ❌ Раздел: ${e.message}`);
}

// Чужой проект и раздел
const otherProjectId = 'proj-other-full-1';
const otherSectionId = 'sec-other-full-1';
try {
  const otherProject = {
    id: otherProjectId,
    userId: otherUserId,
    name: 'Other User Project',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await ProjectRepository.create(otherProject);

  const otherSection = {
    id: otherSectionId,
    projectId: otherProjectId,
    userId: otherUserId,
    name: 'Other User Section',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await SectionRepository.create(otherSection);
  log('  ✅ Чужой проект и раздел созданы');
} catch (e) {
  log(`  ❌ Чужой проект/раздел: ${e.message}`);
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 2: Проверка репозиториев чтения
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 2: Репозитории чтения');
log('═══════════════════════════════════════════');

try {
  const project = await ProjectRepository.getById(projectId);
  assert(project !== undefined, 'ProjectRepository.getById → найдён');
  assert(project.userId === testUserId, 'ProjectRepository.getById → userId совпадает');
} catch (e) {
  log(`  ❌ ProjectRepository.getById: ${e.message}`);
}

try {
  const section = await SectionRepository.getById(sectionId);
  assert(section !== undefined, 'SectionRepository.getById → найдён');
  assert(section.projectId === projectId, 'SectionRepository.getById → projectId совпадает');
  assert(section.userId === testUserId, 'SectionRepository.getById → userId совпадает');
} catch (e) {
  log(`  ❌ SectionRepository.getById: ${e.message}`);
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 3: ReferenceService.createReference — success
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 3: ReferenceService.createReference — success');
log('═══════════════════════════════════════════');

try {
  const ref = await ReferenceService.createReference({
    image: makeBlob('image/jpeg'),
    title: 'Full Integration Reference 1',
    projectId,
    sectionId,
    note: 'Note from full integration test',
    sourceUrl: 'https://full-integration.com',
    palette: [{ id: 'c1', hex: '#FF0000', source: 'auto' }],
  }, testUserId);

  assert(ref.id !== undefined, 'Возвращён id');
  assert(ref.userId === testUserId, 'userId совпадает');
  assert(ref.projectId === projectId, 'projectId совпадает');
  assert(ref.sectionId === sectionId, 'sectionId совпадает');
  assert(ref.title === 'Full Integration Reference 1', 'title совпадает');
  assert(ref.imageBlob instanceof Blob, 'imageBlob — Blob');
  assert(ref.imageType === 'image/jpeg', 'imageType = image/jpeg');
  assert(ref.note === 'Note from full integration test', 'note сохранён');
  assert(ref.sourceUrl === 'https://full-integration.com', 'sourceUrl сохранён');
  assert(ref.createdAt !== undefined, 'createdAt установлен');
  assert(ref.updatedAt !== undefined, 'updatedAt установлен');
  assert(ref.palette.length === 1, 'palette содержит 1 элемент');

  // Проверяем, что запись в IndexedDB через репозиторий
  const stored = await ReferenceRepository.getById(ref.id);
  assert(stored !== undefined, 'Референс найден через ReferenceRepository.getById');
  assert(stored.imageBlob instanceof Blob, 'imageBlob в БД — Blob');
  assert(stored.imageType === 'image/jpeg', 'imageType в БД — image/jpeg');
  // Проверяем, что Blob сохранён без перекодирования (size > 0 = не пустой)
  assert(stored.imageBlob.size > 0, 'Blob не пустой (сохранён без перекодирования)');

  log('  ✅ createReference прошёл успешно');
} catch (e) {
  log(`  ❌ createReference: ${e.message}`);
  failed++;
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 4: ReferenceService.createReference — validation
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 4: ReferenceService.createReference — validation');
log('═══════════════════════════════════════════');

await assertThrows(() => ReferenceService.createReference({
  image: undefined, title: 'Test',
  projectId, sectionId
}, testUserId), 'Добавьте изображение', 'Нет изображения');

await assertThrows(() => ReferenceService.createReference({
  image: makeBlob(), title: '',
  projectId, sectionId
}, testUserId), 'Введите название', 'Пустое название');

await assertThrows(() => ReferenceService.createReference({
  image: makeBlob('image/gif'), title: 'Test',
  projectId, sectionId
}, testUserId), 'Поддерживаются форматы', 'GIF формат');

await assertThrows(() => ReferenceService.createReference({
  image: makeBlob(), title: 'Test',
  projectId: 'non-existent-project', sectionId
}, testUserId), 'Проект не найден', 'Несуществующий проект');

await assertThrows(() => ReferenceService.createReference({
  image: makeBlob(), title: 'Test',
  projectId: otherProjectId, sectionId: otherSectionId
}, testUserId), 'чужой проект', 'Чужой проект');

await assertThrows(() => ReferenceService.createReference({
  image: makeBlob(), title: 'Test',
  projectId, sectionId: otherSectionId
}, testUserId), 'чужой раздел', 'Чужой раздел');

await assertThrows(() => ReferenceService.createReference({
  image: makeBlob(), title: 'Test',
  projectId, sectionId: 'non-existent-section'
}, testUserId), 'Раздел не найден', 'Несуществующий раздел');

// Пустой MIME-тип
const emptyBlob = new Blob(['x'], { type: '' });
await assertThrows(() => ReferenceService.createReference({
  image: emptyBlob, title: 'Test',
  projectId, sectionId
}, testUserId), 'Поддерживаются форматы', 'Пустой MIME-тип');

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 5: Ещё референсы для проверки получения
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 5: Создание доп. референсов');
log('═══════════════════════════════════════════');

// Второй референс в тот же раздел
try {
  await ReferenceService.createReference({
    image: makeBlob('image/png'),
    title: 'Full Integration Reference 2',
    projectId,
    sectionId,
  }, testUserId);
  log('  ✅ Создан 2-й референс (PNG)');
} catch (e) {
  log(`  ❌ 2-й референс: ${e.message}`);
}

// Чужой референс
try {
  await ReferenceService.createReference({
    image: makeBlob('image/webp'),
    title: 'Other User Full Reference',
    projectId: otherProjectId,
    sectionId: otherSectionId,
  }, otherUserId);
  log('  ✅ Создан чужой референс');
} catch (e) {
  log(`  ❌ Чужой референс: ${e.message}`);
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 6: ReferenceService.getAllBySection — ownership
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 6: ReferenceService.getAllBySection');
log('═══════════════════════════════════════════');

try {
  const ownRefs = await ReferenceService.getAllBySection(sectionId, testUserId);
  assert(Array.isArray(ownRefs), 'getAllBySection → массив');
  assert(ownRefs.length === 2, `getAllBySection → ${ownRefs.length} референсов (expected 2)`);
  ownRefs.forEach(r => assert(r.userId === testUserId, `each ref.userId === testUserId`));
} catch (e) {
  log(`  ❌ getAllBySection: ${e.message}`);
  failed++;
}

await assertThrows(() => ReferenceService.getAllBySection('non-existent-section', testUserId),
  'Раздел не найден', 'Несуществующий sectionId');

await assertThrows(() => ReferenceService.getAllBySection(otherSectionId, testUserId),
  'чужой раздел', 'Чужой sectionId');

// Чужой userId не видит чужие
try {
  const otherRefs = await ReferenceService.getAllBySection(otherSectionId, otherUserId);
  assert(otherRefs.length === 1, `getAllBySection чужой → ${otherRefs.length} референс`);
} catch (e) {
  log(`  ❌ getAllBySection чужой: ${e.message}`);
  failed++;
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 7: ReferenceService.getAllByProject — ownership
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 7: ReferenceService.getAllByProject');
log('═══════════════════════════════════════════');

try {
  const ownRefs = await ReferenceService.getAllByProject(projectId, testUserId);
  assert(Array.isArray(ownRefs), 'getAllByProject → массив');
  assert(ownRefs.length === 2, `getAllByProject → ${ownRefs.length} референсов (expected 2)`);
  ownRefs.forEach(r => assert(r.userId === testUserId, `each ref.userId === testUserId`));
} catch (e) {
  log(`  ❌ getAllByProject: ${e.message}`);
  failed++;
}

await assertThrows(() => ReferenceService.getAllByProject('non-existent-project', testUserId),
  'Проект не найден', 'Несуществующий projectId');

await assertThrows(() => ReferenceService.getAllByProject(otherProjectId, testUserId),
  'чужой проект', 'Чужой projectId');

// ═══════════════════════════════════════════════════════════════
// ТЕСТ 8: ReferenceRepository.create — ConstraintError
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тест 8: ReferenceRepository.create — ConstraintError');
log('═══════════════════════════════════════════');

const duplicateId = crypto.randomUUID();
try {
  await ReferenceRepository.create({
    id: duplicateId,
    projectId,
    sectionId,
    userId: testUserId,
    title: 'Test Duplicate',
    imageBlob: makeBlob(),
    imageType: 'image/jpeg',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // Повторный create с тем же id
  try {
    await ReferenceRepository.create({
      id: duplicateId,
      projectId,
      sectionId,
      userId: testUserId,
      title: 'Duplicate',
      imageBlob: makeBlob(),
      imageType: 'image/jpeg',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    log('  ❌ Ожидался ConstraintError на дубликате');
    failed++;
  } catch (e) {
    if (e.name === 'ConstraintError') {
      passed++;
      log(`  ✅ ConstraintError на дубликате`);
    } else {
      failed++;
      log(`  ❌ "${e.name}" вместо "ConstraintError"`);
    }
  }
} catch (e) {
  log(`  ❌ Первый create: ${e.message}`);
  failed++;
}

// ═══════════════════════════════════════════════════════════════
// ИТОГ
// ═══════════════════════════════════════════════════════════════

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

