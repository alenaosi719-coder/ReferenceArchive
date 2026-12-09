/**
 * Интеграционные тесты через настоящую IndexedDB.
 * Запуск: node tests/integration/realIndexedDB.test.js
 *
 * Использует:
 * - setTestMode() → тестовая БД 'reference-archive-tests'
 * - Настоящие ReferenceRepository, ProjectRepository, SectionRepository
 * - Настоящее сохранение Blob и чтение по индексам
 */

import { setTestMode, setProductionMode, getDBName } from '../../src/db/database.js';

// Включаем тестовый режим
setTestMode();

console.log('🧪 Тестовая БД:', getDBName());

// ── Импорты репозиториев ─────────────────────────────────────

const ReferenceRepository = (await import('../../src/repositories/referenceRepository.js')).default;
const ProjectRepository = (await import('../../src/repositories/projectRepository.js')).default;
const SectionRepository = (await import('../../src/repositories/sectionRepository.js')).default;

// ── ReferenceService — перегружаем модуль с новым openDB ─────

// Поскольку ReferenceService импортировал openDB из 'idb' статически,
// а setTestMode() меняет глобальное состояние currentDBName,
// нам нужно перегрузить модуль referenceService после setTestMode().
// Но так как import уже произошёл — создаём тестовую обёртку.

const { openDB } = await import('idb');
const { validateReferenceForm } = await import('../../src/utils/validation.js');
const { isSupportedImage, validateImageFile } = await import('../../src/utils/imageUtils.js');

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

// ── Создание Blob-функции ──────────────────────────────────────

function makeBlob(type) {
  return new Blob(['\xFF\xD8\xFF'], { type: type || 'image/jpeg' });
}

// ── Очистка тестовой БД перед тестами ─────────────────────────

async function clearTestDB() {
  const db = await openDB(getDBName(), 1);
  const tx = db.transaction(['users', 'projects', 'sections', 'references'], 'readwrite');
  const stores = ['users', 'projects', 'sections', 'references'];
  for (const name of stores) {
    const store = tx.objectStore(name);
    await store.clear();
  }
  await tx.done;
  log('🧹 Очистка тестовой БД завершена');
}

// ── Helper: создать проект и раздел через репозитории ─────────

async function createProjectAndSection(userId, projectName, sectionName) {
  const projectId = crypto.randomUUID();
  const sectionId = crypto.randomUUID();
  const now = new Date().toISOString();

  const project = {
    id: projectId,
    userId,
    name: projectName,
    createdAt: now,
    updatedAt: now,
  };

  const section = {
    id: sectionId,
    projectId,
    userId,
    name: sectionName,
    createdAt: now,
    updatedAt: now,
  };

  // Создаём через репозитории (как делает ProjectService)
  const db = await openDB(getDBName(), 1);
  const tx = db.transaction(['projects', 'sections', 'references'], 'readwrite');
  await tx.objectStore('projects').put(project);
  await tx.objectStore('sections').put(section);
  await tx.done;

  return { project, section };
}

// ── Helper: создать референс через сервис ─────────────────────

async function createReferenceInService(project, section, userId, imageData) {
  // Создаём полный ReferenceService динамически (перегружая import)
  const ReferenceServiceModule = await import('../../src/services/referenceService.js');
  const ReferenceService = ReferenceServiceModule.default;

  return ReferenceService.createReference(
    {
      image: makeBlob('image/jpeg'),
      title: imageData.title || 'Test Reference',
      projectId: project.id,
      sectionId: section.id,
      note: imageData.note || null,
      sourceUrl: imageData.sourceUrl || null,
      palette: imageData.palette || [],
    },
    userId
  );
}

// ── Создаём тестового пользователя ─────────────────────────────

async function createTestUser(userId, email) {
  const db = await openDB(getDBName(), 1);
  const user = {
    id: userId,
    name: 'Test User',
    email: email,
    passwordHash: 'dummy-hash',
    salt: 'dummy-salt',
    createdAt: new Date().toISOString(),
  };
  await db.put('users', user);
  return user;
}

// ═══════════════════════════════════════════════════════════════
// ТЕСТЫ
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('Тесты через настоящую IndexedDB');
log('═══════════════════════════════════════════');

try {
  await clearTestDB();
} catch (e) {
  log(`⚠️ Очистка не удалась (возможно, БД не создана): ${e.message}`);
  // БД создастся автоматически при первом обращении
}

// ── Тест 1: Создание пользователя, проекта, раздела ───────────

log('');
log('👤 Тест 1: Создание пользователя, проекта, раздела');

const testUserId = 'test-user-real-db';
const otherUserId = 'other-user-real-db';

try {
  await createTestUser(testUserId, 'test-real-db@example.com');
  log('  ✅ Пользователь создан');
} catch (e) {
  log(`  ⚠️ Пользователь уже существует или ошибка: ${e.message}`);
}

try {
  await createTestUser(otherUserId, 'other-real-db@example.com');
  log('  ✅ Другой пользователь создан');
} catch (e) {
  log(`  ⚠️ Другой пользователь уже существует: ${e.message}`);
}

let ownedProject, ownedSection, otherProject, otherSection;

try {
  ownedProject = await createProjectAndSection(testUserId, 'Real DB Test Project', 'Real DB Test Section');
  log(`  ✅ Проект: ${ownedProject.project.id}`);
  log(`  ✅ Раздел: ${ownedProject.section.id}`);
} catch (e) {
  log(`  ❌ Создание проекта: ${e.message}`);
}

try {
  otherProject = await createProjectAndSection(otherUserId, 'Other Real DB Project', 'Other Section');
  log(`  ✅ Чужой проект: ${otherProject.project.id}`);
  log(`  ✅ Чужой раздел: ${otherProject.section.id}`);
} catch (e) {
  log(`  ❌ Создание чужого проекта: ${e.message}`);
}

// ── Тест 2: ProjectRepository.getById ─────────────────────────

log('');
log('📦 Тест 2: ProjectRepository.getById');

try {
  const proj = await ProjectRepository.getById(ownedProject.project.id);
  assert(proj !== undefined, 'Проект найден');
  assert(proj.userId === testUserId, 'userId совпадает');
  assert(proj.name === 'Real DB Test Project', 'name совпадает');
} catch (e) {
  log(`  ❌ ProjectRepository.getById: ${e.message}`);
}

// ── Тест 3: SectionRepository.getById ─────────────────────────

log('');
log('📦 Тест 3: SectionRepository.getById');

try {
  const sec = await SectionRepository.getById(ownedProject.section.id);
  assert(sec !== undefined, 'Раздел найден');
  assert(sec.userId === testUserId, 'userId совпадает');
  assert(sec.projectId === ownedProject.project.id, 'projectId совпадает');
} catch (e) {
  log(`  ❌ SectionRepository.getById: ${e.message}`);
}

// ── Тест 4: ReferenceRepository.create + Blob ─────────────────

log('');
log('📝 Тест 4: ReferenceRepository.create + Blob');

const testRefId = crypto.randomUUID();
const testRefBlob = new Blob(['\xFF\xD8\xFF\xE0'], { type: 'image/jpeg' });

try {
  await ReferenceRepository.create({
    id: testRefId,
    projectId: ownedProject.project.id,
    sectionId: ownedProject.section.id,
    userId: testUserId,
    title: 'Real DB Reference 1',
    imageBlob: testRefBlob,
    imageType: 'image/jpeg',
    note: 'Note from real DB test',
    sourceUrl: 'https://example.com',
    palette: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  log('  ✅ ReferenceRepository.create выполнен');

  // Проверяем, что запись в БД
  const ref = await ReferenceRepository.getById(testRefId);
  assert(ref !== undefined, 'Референс найден по ID');
  assert(ref.imageBlob instanceof Blob, 'imageBlob — Blob');
  assert(ref.imageType === 'image/jpeg', 'imageType = image/jpeg');
  assert(ref.note === 'Note from real DB test', 'note сохранён');
  assert(ref.sourceUrl === 'https://example.com', 'sourceUrl сохранён');
  assert(ref.imageBlob.size > 0, 'Blob не пустой');

  // Проверяем, что imageBlob не перекодирован (4 байта как создали)
  assert(ref.imageBlob.size === testRefBlob.size, 'Blob сохранён без перекодирования');

} catch (e) {
  log(`  ❌ ReferenceRepository.create: ${e.message}`);
}

// ── Тест 5: ReferenceRepository.getBySectionId + Ownership ────

log('');
log('📝 Тест 5: ReferenceRepository.getBySectionId + Ownership');

const ref2Id = crypto.randomUUID();
try {
  await ReferenceRepository.create({
    id: ref2Id,
    projectId: ownedProject.project.id,
    sectionId: ownedProject.section.id,
    userId: testUserId,
    title: 'Real DB Reference 2',
    imageBlob: new Blob(['test'], { type: 'image/png' }),
    imageType: 'image/png',
    note: null,
    sourceUrl: null,
    palette: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  log('  ✅ Создан 2-й референс');
} catch (e) {
  log(`  ❌ Создание 2-го референса: ${e.message}`);
}

// Чужой референс
try {
  await ReferenceRepository.create({
    id: crypto.randomUUID(),
    projectId: otherProject.project.id,
    sectionId: otherProject.section.id,
    userId: otherUserId,
    title: 'Other User Real DB Ref',
    imageBlob: makeBlob('image/webp'),
    imageType: 'image/webp',
    note: null,
    sourceUrl: null,
    palette: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  log('  ✅ Создан чужой референс');
} catch (e) {
  log(`  ❌ Создание чужого референса: ${e.message}`);
}

try {
  const refsBySection = await ReferenceRepository.getBySectionId(ownedProject.section.id);
  log(`  getBySectionId вернул ${refsBySection.length} референсов`);
  assert(refsBySection.length === 2, 'В разделе 2 референса');

  // Фильтруем по userId (это делает ReferenceService.getAllBySection)
  const ownRefs = refsBySection.filter(r => r.userId === testUserId);
  assert(ownRefs.length === 2, 'Свои референсы в разделе: 2');
} catch (e) {
  log(`  ❌ getBySectionId: ${e.message}`);
}

// ── Тест 6: ReferenceRepository.getByProjectId ────────────────

log('');
log('📝 Тест 6: ReferenceRepository.getByProjectId');

try {
  const refsByProject = await ReferenceRepository.getByProjectId(ownedProject.project.id);
  log(`  getByProjectId вернул ${refsByProject.length} референсов`);
  assert(refsByProject.length === 2, 'В проекте 2 референса');
} catch (e) {
  log(`  ❌ getByProjectId: ${e.message}`);
}

// ── Тест 7: ConstraintError на дубликат ──────────────────────

log('');
log('📝 Тест 7: ConstraintError на дубликат');

try {
  await ReferenceRepository.create({
    id: testRefId, // тот же ID
    projectId: ownedProject.project.id,
    sectionId: ownedProject.section.id,
    userId: testUserId,
    title: 'Duplicate',
    imageBlob: makeBlob(),
    imageType: 'image/jpeg',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  log('  ❌ Ожидался ConstraintError');
  failed++;
} catch (e) {
  if (e.name === 'ConstraintError') {
    passed++;
    log(`  ✅ ConstraintError (не перезаписывает)`);
  } else {
    failed++;
    log(`  ❌ Ошибка "${e.name}" вместо "ConstraintError"`);
  }
}

// ── Тест 8: Проверка ownership через ReferenceService ────────

log('');
log('═══════════════════════════════════════════');
log('Проверка ownership через ReferenceService');
log('═══════════════════════════════════════════');

// Перегружаем модуль — так как ReferenceService импортировал openDB статически,
// нужно перегрузить его с новым getDBName.
// Для этого перегружаем import
const { openDB: realOpenDB } = await import('idb');

// ReferenceService использует openDB напрямую, а getDBName() уже возвращает 'reference-archive-tests'
// после setTestMode(). Значит ReferenceService будет работать с тестовой БД.

// Создаём ReferenceService динамически
const RefServiceModule = await import('../../src/services/referenceService.js');
const ReferenceService = RefServiceModule.default;

log('');
log('🔐 Тест 8: ReferenceService.createReference — success');

try {
  const ref = await ReferenceService.createReference({
    image: makeBlob('image/jpeg'),
    title: 'Service Test Reference',
    projectId: ownedProject.project.id,
    sectionId: ownedProject.section.id,
    note: 'Created via ReferenceService',
    sourceUrl: 'https://service-test.com',
  }, testUserId);

  assert(ref.id !== undefined, 'Возвращён id');
  assert(ref.userId === testUserId, 'userId совпадает');
  assert(ref.projectId === ownedProject.project.id, 'projectId совпадает');
  assert(ref.sectionId === ownedProject.section.id, 'sectionId совпадает');
  assert(ref.imageBlob instanceof Blob, 'imageBlob — Blob');
  assert(ref.imageType === 'image/jpeg', 'imageType = image/jpeg');
  assert(ref.note === 'Created via ReferenceService', 'note сохранён');
  assert(ref.sourceUrl === 'https://service-test.com', 'sourceUrl сохранён');
  assert(ref.createdAt !== undefined, 'createdAt установлен');
  assert(ref.updatedAt !== undefined, 'updatedAt установлен');
  assert(ref.palette.length === 0, 'palette = []');

  // Проверяем, что референс в БД
  const stored = await ReferenceRepository.getById(ref.id);
  assert(stored !== undefined, 'Референс найден в БД');
  assert(stored.imageBlob instanceof Blob, 'imageBlob в БД — Blob');
  assert(stored.imageType === 'image/jpeg', 'imageType в БД');

  log('  ✅ Все поля сохранены корректно');
} catch (e) {
  log(`  ❌ createReference: ${e.message}`);
  failed++;
}

log('');
log('🔐 Тест 9: ReferenceService.createReference — validation');

assertThrows(() => ReferenceService.createReference({
  image: undefined, title: 'Test',
  projectId: ownedProject.project.id, sectionId: ownedProject.section.id
}, testUserId), 'Добавьте изображение', 'Нет изображения');

assertThrows(() => ReferenceService.createReference({
  image: makeBlob('image/jpeg'), title: '',
  projectId: ownedProject.project.id, sectionId: ownedProject.section.id
}, testUserId), 'Введите название', 'Пустое название');

assertThrows(() => ReferenceService.createReference({
  image: makeBlob('image/gif'), title: 'Test',
  projectId: ownedProject.project.id, sectionId: ownedProject.section.id
}, testUserId), 'Поддерживаются форматы', 'GIF формат');

assertThrows(() => ReferenceService.createReference({
  image: makeBlob('image/jpeg'), title: 'Test',
  projectId: 'non-existent-project', sectionId: ownedProject.section.id
}, testUserId), 'Проект не найден', 'Несуществующий проект');

assertThrows(() => ReferenceService.createReference({
  image: makeBlob('image/jpeg'), title: 'Test',
  projectId: otherProject.project.id, sectionId: otherProject.section.id
}, testUserId), 'чужой проект', 'Чужой проект');

assertThrows(() => ReferenceService.createReference({
  image: makeBlob('image/jpeg'), title: 'Test',
  projectId: ownedProject.project.id, sectionId: otherProject.section.id
}, testUserId), 'чужой раздел', 'Чужой раздел');

log('');
log('🔐 Тест 10: ReferenceService.getAllBySection — ownership');

try {
  const ownRefs = await ReferenceService.getAllBySection(ownedProject.section.id, testUserId);
  assert(Array.isArray(ownRefs), 'Возвращён массив');
  assert(ownRefs.length >= 2, `getAllBySection → ${ownRefs.length} референсов (own)`);
  ownRefs.forEach(r => assert(r.userId === testUserId, `each ref.userId === testUserId (${r.userId})`));
} catch (e) {
  log(`  ❌ getAllBySection: ${e.message}`);
  failed++;
}

assertThrows(() => ReferenceService.getAllBySection('non-existent-section', testUserId),
  'Раздел не найден', 'Несуществующий sectionId');

assertThrows(() => ReferenceService.getAllBySection(otherProject.section.id, testUserId),
  'чужой раздел', 'Чужой sectionId');

log('');
log('🔐 Тест 11: ReferenceService.getAllByProject — ownership');

try {
  const ownRefs = await ReferenceService.getAllByProject(ownedProject.project.id, testUserId);
  assert(Array.isArray(ownRefs), 'Возвращён массив');
  assert(ownRefs.length >= 3, `getAllByProject → ${ownRefs.length} референсов (own)`);
  ownRefs.forEach(r => assert(r.userId === testUserId, `each ref.userId === testUserId (${r.userId})`));
} catch (e) {
  log(`  ❌ getAllByProject: ${e.message}`);
  failed++;
}

assertThrows(() => ReferenceService.getAllByProject('non-existent-project', testUserId),
  'Проект не найден', 'Несуществующий projectId');

assertThrows(() => ReferenceService.getAllByProject(otherProject.project.id, testUserId),
  'чужой проект', 'Чужой projectId');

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
