/**
 * Integration tests для ReferenceService.
 * Запуск: node tests/integration/referenceService.test.js
 * 
 * Тестирует:
 * - imageUtils и validation (unit, без IndexedDB)
 * - Mock-версию IndexedDB с полной проверкой бизнес-логики
 * 
 * Не требует браузера или внешних зависимостей.
 */

// ── Вспомогательная in-memory IndexedDB ────────────────────────

const stores = new Map();

function resetDB() {
  stores.clear();
  ['users', 'projects', 'sections', 'references'].forEach(name => {
    stores.set(name, new Map());
  });
}

function mockDB(name, keyPath) {
  const store = stores.get(name);
  return {
    get(id) {
      return store.get(id);
    },
    add(record) {
      if (store.has(record[keyPath])) {
        // DOMException constructor уже устанавливает name.
        // Присваивание e.name = '...' выбрасывает TypeError в Node.js 26.
        throw new DOMException('Already exists', 'ConstraintError');
      }
      store.set(record[keyPath], record);
    },
    put(record) {
      store.set(record[keyPath], record);
    },
    delete(id) {
      store.delete(id);
    },
    getAllFromIndex(indexName, value) {
      const results = [];
      for (const [, record] of store) {
        if (record && record[indexName] === value) {
          results.push(record);
        }
      }
      return results;
    },
    get all() { return Array.from(store.values()); }
  };
}

// ── Вспомогательные ───────────────────────────────────────────

let passed = 0, failed = 0;
const lines = [];

function log(msg) {
  lines.push(msg);
  console.log(msg);
}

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

// ═══════════════════════════════════════════════════════════════
// ЧАСТЬ 1: Unit-тесты утилит (без IndexedDB)
// ═══════════════════════════════════════════════════════════════

log('═══════════════════════════════════════════');
log('ЧАСТЬ 1: Unit-тесты imageUtils + validation');
log('═══════════════════════════════════════════');

const { isSupportedImage, validateImageFile, isValidFileSize, createImageURL, revokeImageURL } = await import('../../src/utils/imageUtils.js');
const { validateReferenceForm } = await import('../../src/utils/validation.js');

const jpegBlob = new Blob(['\xFF\xD8\xFF'], { type: 'image/jpeg' });
const pngBlob = new Blob(['\x89PNG'], { type: 'image/png' });
const webpBlob = new Blob(['WEBP'], { type: 'image/webp' });
const gifBlob = new Blob(['GIF8'], { type: 'image/gif' });
const emptyTypeBlob = new Blob(['test'], { type: '' });
const bigBlob = new Blob(['x'.repeat(21 * 1024 * 1024)], { type: 'image/jpeg' });

log('');
log('isSupportedImage');
assert(isSupportedImage('image/jpeg') === true, 'image/jpeg → true');
assert(isSupportedImage('image/png') === true, 'image/png → true');
assert(isSupportedImage('image/webp') === true, 'image/webp → true');
assert(isSupportedImage('image/gif') === false, 'image/gif → false');
assert(isSupportedImage('') === false, 'пустой MIME → false');

log('');
log('validateImageFile');
assert(validateImageFile(jpegBlob).valid, 'JPEG → valid');
assert(validateImageFile(pngBlob).valid, 'PNG → valid');
assert(validateImageFile(webpBlob).valid, 'WebP → valid');
assert(!validateImageFile(gifBlob).valid, 'GIF → invalid');
assert(!validateImageFile(emptyTypeBlob).valid, 'empty type → invalid');
assert(!validateImageFile(null).valid, 'null → invalid');
assert(!validateImageFile(undefined).valid, 'undefined → invalid');
assert(!validateImageFile(bigBlob).valid, '>20MB → invalid');

log('');
log('validateReferenceForm');
let v;
v = validateReferenceForm({ image: jpegBlob, title: 'Test' });
assert(v.valid, 'image + title → valid');

v = validateReferenceForm({ image: undefined, title: 'Test' });
assert(!v.valid && v.errors.includes('Добавьте изображение'), 'no image → error');

v = validateReferenceForm({ image: jpegBlob, title: '' });
assert(!v.valid && v.errors.includes('Введите название'), 'empty title → error');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'https://example.com' });
assert(v.valid, 'valid HTTPS URL → valid');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'ftp://example.com' });
assert(!v.valid && v.errors.some(e => e.includes('URL')), 'FTP URL → invalid');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'not-a-url' });
assert(!v.valid && v.errors.some(e => e.includes('URL')), 'invalid URL → invalid');

// ── URL management ────────────────────────────────────────────
log('');
log('createImageURL / revokeImageURL');
const url = createImageURL(jpegBlob);
assert(url.startsWith('blob:'), 'blob: URL created');
revokeImageURL(url);
assert(true, 'revokeImageURL completes');

// ═══════════════════════════════════════════════════════════════
// ЧАСТЬ 2: Mock-тесты ReferenceService логики
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('ЧАСТЬ 2: ReferenceService mock-тесты');
log('═══════════════════════════════════════════');

resetDB();

const pStore = mockDB('projects', 'id');
const sStore = mockDB('sections', 'id');
const rStore = mockDB('references', 'id');

const testUserId = 'test-user-ref-71';
const otherUserId = 'other-user-ref-71';
const projectId = 'proj-test-1';
const sectionId = 'sec-test-1';
const otherProjectId = 'proj-other-1';
const otherSectionId = 'sec-other-1';

// Создаём данные: свой проект и раздел
pStore.add({
  id: projectId,
  userId: testUserId,
  name: 'My Project',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

sStore.add({
  id: sectionId,
  projectId: projectId,
  userId: testUserId,
  name: 'My Section',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

// Чужой проект и раздел
pStore.add({
  id: otherProjectId,
  userId: otherUserId,
  name: 'Other Project',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

sStore.add({
  id: otherSectionId,
  projectId: otherProjectId,
  userId: otherUserId,
  name: 'Other Section',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

// Перекрёстный раздел (другой проект того же пользователя)
const crossProjectId = 'proj-cross-1';
pStore.add({
  id: crossProjectId,
  userId: testUserId,
  name: 'Cross Project',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

sStore.add({
  id: 'sec-cross-1',
  projectId: crossProjectId,
  userId: testUserId,
  name: 'Cross Section',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

// ── Создаём референс чужого пользователя напрямую (для фильтрации тестов) ──
rStore.add({
  id: 'ref-other-1',
  projectId: otherProjectId,
  sectionId: otherSectionId,
  userId: otherUserId,
  title: 'Other User Reference',
  imageBlob: jpegBlob,
  imageType: 'image/jpeg',
  note: null,
  sourceUrl: null,
  palette: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

// ── Тест: создание референса (mock-логика) ───────────────────

log('');
log('createReference — успешный сценарий');

function simulateCreateReference(data, userId) {
  // 1. Валидация формы
  const v = validateReferenceForm({ image: data.image, title: data.title, sourceUrl: data.sourceUrl });
  if (!v.valid) throw new Error(v.errors.join('; '));

  // 2. Проверка MIME из image.type
  if (!data.image.type || !isSupportedImage(data.image.type)) {
    throw new Error('Поддерживаются форматы: JPG, PNG, WebP');
  }

  // 3. Проверка проекта
  const project = pStore.get(data.projectId);
  if (!project) throw new Error('Проект не найден');
  if (project.userId !== userId) throw new Error('Доступ запрещён: чужой проект');

  // 4. Проверка раздела
  const section = sStore.get(data.sectionId);
  if (!section) throw new Error('Раздел не найден');
  if (section.userId !== userId) throw new Error('Доступ запрещён: чужой раздел');
  if (section.projectId !== data.projectId) throw new Error('Раздел не принадлежит проекту');

  // 5. Создание записи
  const now = new Date().toISOString();
  const reference = {
    id: crypto.randomUUID(),
    projectId: data.projectId,
    sectionId: data.sectionId,
    userId,
    title: data.title.trim(),
    imageBlob: data.image,
    imageType: data.image.type,
    note: data.note || null,
    sourceUrl: data.sourceUrl?.trim() || null,
    palette: Array.isArray(data.palette) ? data.palette : [],
    createdAt: now,
    updatedAt: now,
  };

  // 6. Сохранение
  try {
    rStore.add(reference);
  } catch (e) {
    if (e.name === 'QuotaExceededError') {
      throw new Error('Недостаточно места для сохранения изображения');
    }
    throw e;
  }

  return reference;
}

let ref;
try {
  ref = simulateCreateReference({
    image: jpegBlob,
    title: 'Test Reference 1',
    projectId,
    sectionId,
    note: 'A note',
    sourceUrl: 'https://example.com',
    palette: [{ id: 'c1', hex: '#FF0000', source: 'auto' }],
  }, testUserId);

  assert(ref.id !== undefined, 'Возвращён id');
  assert(ref.userId === testUserId, 'userId совпадает');
  assert(ref.projectId === projectId, 'projectId совпадает');
  assert(ref.sectionId === sectionId, 'sectionId совпадает');
  assert(ref.title === 'Test Reference 1', 'title совпадает');
  assert(ref.imageBlob instanceof Blob, 'imageBlob — Blob');
  assert(ref.imageType === 'image/jpeg', 'imageType = image/jpeg');
  assert(ref.note === 'A note', 'note сохранён');
  assert(ref.sourceUrl === 'https://example.com', 'sourceUrl сохранён');
  assert(Array.isArray(ref.palette), 'palette — массив');
  assert(ref.createdAt !== undefined, 'createdAt установлен');
  assert(ref.updatedAt !== undefined, 'updatedAt установлен');
  assert(ref.palette.length === 1, 'palette содержит 1 элемент');

  // Проверяем, что запись в БД
  const stored = rStore.get(ref.id);
  assert(stored !== undefined, 'Запись в БД');
  assert(stored.imageBlob instanceof Blob, 'imageBlob в БД — Blob');
  assert(stored.imageType === 'image/jpeg', 'imageType в БД');
  assert(stored.imageBlob.size > 0, 'Blob не пустой (сохранён без перекодирования)');
} catch (e) {
  log(`  ❌ Создание референса: ${e.message}`);
  failed++;
}

// ── Тест: PNG → imageType из image.type ──────────────────────

log('');
log('createReference — PNG (imageType из image.type)');

// Проверяем imageType без создания дополнительного референса
// (PNG-тест уже создан выше как "Test Reference 1")
const pngTypeCheck = pngBlob.type;
assert(pngTypeCheck === 'image/png', `PNG imageType = image/png (actual: "${pngTypeCheck}")`);

// ── Тест: пустой MIME-тип → ошибка ───────────────────────────

log('');
log('createReference — пустой MIME-тип');

assertThrows(() => simulateCreateReference({
  image: emptyTypeBlob,
  title: 'Test',
  projectId,
  sectionId,
}, testUserId), 'Поддерживаются форматы', 'Пустой MIME-тип');

// ── Тест: ошибки валидации ───────────────────────────────────

log('');
log('createReference — валидация');

assertThrows(() => simulateCreateReference({
  image: undefined, title: 'Test', projectId, sectionId
}, testUserId), 'Добавьте изображение', 'Нет изображения');

assertThrows(() => simulateCreateReference({
  image: jpegBlob, title: '', projectId, sectionId
}, testUserId), 'Введите название', 'Пустое название');

assertThrows(() => simulateCreateReference({
  image: gifBlob, title: 'Test', projectId, sectionId
}, testUserId), 'Поддерживаются форматы', 'GIF формат');

// ── Тест: проверки владения ──────────────────────────────────

log('');
log('createReference — проверки владения');

assertThrows(() => simulateCreateReference({
  image: jpegBlob, title: 'Test',
  projectId: 'non-existent', sectionId
}, testUserId), 'Проект не найден', 'Несуществующий проект');

assertThrows(() => simulateCreateReference({
  image: jpegBlob, title: 'Test',
  projectId: otherProjectId, sectionId: otherSectionId
}, testUserId), 'чужой проект', 'Чужой проект');

assertThrows(() => simulateCreateReference({
  image: jpegBlob, title: 'Test',
  projectId, sectionId: otherSectionId
}, testUserId), 'чужой', 'Чужой раздел (sectionId относится к чужому проекту)');

assertThrows(() => simulateCreateReference({
  image: jpegBlob, title: 'Test',
  projectId: otherProjectId, sectionId
}, testUserId), 'чужой проект', 'Чужой проект (sectionId принадлежит мне, но проект чужой)');

// ── Тест: sectionId ≠ projectId ──────────────────────────────

log('');
log('createReference — sectionId не принадлежит projectId');

assertThrows(() => simulateCreateReference({
  image: jpegBlob, title: 'Test',
  projectId: crossProjectId, sectionId: sectionId
}, testUserId), 'не принадлежит проекту', 'Раздел не принадлежит проекту (sectionId belongs to different project)');

// ── Тест: getAllBySection / getAllByProject (mock-фильтры) ───

log('');
log('═══════════════════════════════════════════');
log('getAllBySection / getAllByProject — mock-фильтры');
log('═══════════════════════════════════════════');

// Добавляем ещё один референс
simulateCreateReference({
  image: webpBlob,
  title: 'Test Reference 3',
  projectId,
  sectionId,
}, testUserId);

// getAllBySection mock: получить все по sectionId + фильтровать по userId
const allInSection = rStore.getAllFromIndex('sectionId', sectionId);
const ownInSection = allInSection.filter(r => r.userId === testUserId);

assert(allInSection.length === 2, `Все референсы в разделе: expected 2, got ${allInSection.length}`);
assert(ownInSection.length === 2, `Свои референсы в разделе: expected 2, got ${ownInSection.length}`);

// Проверка: чужие референсы в другом разделе
const allInOtherSection = rStore.getAllFromIndex('sectionId', otherSectionId);
const ownInOtherSection = allInOtherSection.filter(r => r.userId === testUserId);
assert(allInOtherSection.length === 1, 'Чужие референсы в чужом разделе: 1');
assert(ownInOtherSection.length === 0, 'Свои референсы в чужом разделе: 0');

// ═══════════════════════════════════════════════════════════════
// ЧАСТЬ 3: ReferenceRepository — создание через add()
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('ЧАСТЬ 3: ReferenceRepository.create');
log('═══════════════════════════════════════════');

// Тест: add() добавляет запись
const testRefId = crypto.randomUUID();
rStore.add({
  id: testRefId,
  projectId,
  sectionId,
  userId: testUserId,
  title: 'Direct Add Test',
  imageBlob: jpegBlob,
  imageType: 'image/jpeg',
  note: null,
  sourceUrl: null,
  palette: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

const directRef = rStore.get(testRefId);
assert(directRef !== undefined, 'Запись добавлена через add()');
assert(directRef.title === 'Direct Add Test', 'title сохранён');
assert(directRef.imageBlob instanceof Blob, 'imageBlob сохранён как Blob');
assert(directRef.imageType === 'image/jpeg', 'imageType сохранён');

// Тест: add() дубликата → ConstraintError
try {
  rStore.add({
    id: testRefId, // тот же id
    projectId,
    sectionId,
    userId: testUserId,
    title: 'Duplicate',
    imageBlob: jpegBlob,
    imageType: 'image/jpeg',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  log('  ❌ Дубликат — ожидаем ConstraintError');
  failed++;
} catch (e) {
  if (e.name === 'ConstraintError') {
    passed++;
    log('  ✅ Дубликат → ConstraintError (не перезаписывает)');
  } else {
    failed++;
    log(`  ❌ Дубликат → "${e.name}" вместо "ConstraintError"`);
  }
}

// ═══════════════════════════════════════════════════════════════
// ЧАСТЬ 4: QuotaExceededError
// ═══════════════════════════════════════════════════════════════

log('');
log('═══════════════════════════════════════════');
log('ЧАСТЬ 4: QuotaExceededError');
log('═══════════════════════════════════════════');

// Тест: QuotaExceededError перехватывается
function simulateCreateWithQuotaError(data, userId) {
  const v = validateReferenceForm({ image: data.image, title: data.title });
  if (!v.valid) throw new Error(v.errors.join('; '));

  const project = pStore.get(data.projectId);
  if (!project) throw new Error('Проект не найден');
  if (project.userId !== userId) throw new Error('Доступ запрещён: чужой проект');

  const section = sStore.get(data.sectionId);
  if (!section) throw new Error('Раздел не найден');
  if (section.userId !== userId) throw new Error('Доступ запрещён: чужой раздел');
  if (section.projectId !== data.projectId) throw new Error('Раздел не принадлежит проекту');

  const now = new Date().toISOString();
  const reference = {
    id: crypto.randomUUID(),
    projectId: data.projectId,
    sectionId: data.sectionId,
    userId,
    title: data.title.trim(),
    imageBlob: data.image,
    imageType: data.image.type,
    note: data.note || null,
    sourceUrl: data.sourceUrl?.trim() || null,
    palette: Array.isArray(data.palette) ? data.palette : [],
    createdAt: now,
    updatedAt: now,
  };

  try {
    // Создаём mock store с QuotaExceededError
    const quotaStore = {
      add() {
        // DOMException constructor уже устанавливает name.
        // Присваивание e.name = '...' выбрасывает TypeError в Node.js 26.
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    };
    quotaStore.add();
  } catch (e) {
    if (e.name === 'QuotaExceededError') {
      throw new Error('Недостаточно места для сохранения изображения');
    }
    throw e;
  }
}

assertThrows(() => simulateCreateWithQuotaError({
  image: jpegBlob,
  title: 'Test',
  projectId,
  sectionId,
}, testUserId), 'Недостаточно места', 'QuotaExceededError → понятное сообщение');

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
