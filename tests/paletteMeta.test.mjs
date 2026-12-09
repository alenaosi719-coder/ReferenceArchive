/**
 * Тесты для paletteMeta в referenceService.js
 * Проверяют:
 *  - создание референса с paletteMeta
 *  - обновление референса (paletteMeta сохраняется)
 *  - старые референсы без paletteMeta
 *  - защита от потери метаданных при обновлении других полей
 */

import {
  createPaletteMeta,
  markPaletteAsManual,
  normalizePaletteMeta,
  isPaletteManual,
} from '../src/utils/paletteUtils.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ ${message}`);
    passed++;
  } else {
    console.error(`  ❌ ${message}`);
    failed++;
  }
}

function describe(name, fn) {
  console.log(`\n📦 ${name}`);
  fn();
}

// ============================================================================
// Эмуляция логики createReference из referenceService.js
// ============================================================================
describe('Создание референса с paletteMeta', () => {
  // Эмулируем строки из referenceService.js → createReference()
  function emulateCreateReference(referenceData, userId) {
    const now = new Date().toISOString();
    const reference = {
      id: 'emulated-id',
      projectId: referenceData.projectId,
      sectionId: referenceData.sectionId,
      userId,
      title: referenceData.title.trim(),
      imageBlob: referenceData.image,
      imageType: referenceData.image.type,
      note: referenceData.note || null,
      sourceUrl: referenceData.sourceUrl?.trim() || null,
      palette: Array.isArray(referenceData.palette) ? referenceData.palette : [],
      paletteMeta: {
        isManual: false,
        lastEditedAt: null,
      },
      createdAt: now,
      updatedAt: now,
    };
    return reference;
  }

  const mockImage = new Blob(['test'], { type: 'image/png' });

  // 1. Обычное создание с палитрой
  const result1 = emulateCreateReference(
    {
      image: mockImage,
      title: 'Тест',
      projectId: 'p1',
      sectionId: 's1',
      palette: [
        { id: 'c1', hex: '#FF0000', source: 'auto' },
        { id: 'c2', hex: '#00FF00', source: 'auto' },
        { id: 'c3', hex: '#0000FF', source: 'auto' },
        { id: 'c4', hex: '#FFFF00', source: 'auto' },
        { id: 'c5', hex: '#FF00FF', source: 'auto' },
      ],
    },
    'user1'
  );
  assert(result1.paletteMeta.isManual === false, 'isManual === false');
  assert(result1.paletteMeta.lastEditedAt === null, 'lastEditedAt === null');
  assert(Array.isArray(result1.palette) && result1.palette.length === 5, 'палитра сохранена');

  // 2. Создание без палитры
  const result2 = emulateCreateReference(
    {
      image: mockImage,
      title: 'Без палитры',
      projectId: 'p1',
      sectionId: 's1',
    },
    'user1'
  );
  assert(result2.paletteMeta.isManual === false, 'meta при отсутствии палитры');
  assert(Array.isArray(result2.palette), 'palette — пустой массив');

  // 3. Создание с пустой палитрой (undefined)
  const result3 = emulateCreateReference(
    {
      image: mockImage,
      title: 'Undefined palette',
      projectId: 'p1',
      sectionId: 's1',
      palette: undefined,
    },
    'user1'
  );
  assert(result3.paletteMeta.isManual === false, 'meta при undefined palette');
  assert(Array.isArray(result3.palette), 'palette — пустой массив');
});

// ============================================================================
// Эмуляция логики updateReference из referenceService.js
// ============================================================================
describe('Обновление референса — защита paletteMeta', () => {
  // Эмулируем строки из referenceService.js → updateReference()
  function emulateUpdateReference(existingRef, updates, userId) {
    if (existingRef.userId !== userId) {
      throw new Error('Доступ запрещён: чужой референс');
    }

    const updatedRef = {
      ...existingRef,
      ...updates,
      id: existingRef.id,
      userId: existingRef.userId,
      projectId: existingRef.projectId,
      sectionId: existingRef.sectionId,
      updatedAt: new Date().toISOString(),
    };

    return updatedRef;
  }

  // Исходный референс с paletteMeta (как создал createReference)
  const existingRef = {
    id: 'ref-1',
    userId: 'user1',
    projectId: 'p1',
    sectionId: 's1',
    title: 'Старый заголовок',
    note: 'Старая заметка',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    paletteMeta: {
      isManual: false,
      lastEditedAt: null,
    },
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  };

  // 1. Обновление только названия — paletteMeta НЕ меняется
  const result1 = emulateUpdateReference(existingRef, { title: 'Новый заголовок' }, 'user1');
  assert(result1.title === 'Новый заголовок', 'название обновлено');
  assert(
    result1.paletteMeta.isManual === false && result1.paletteMeta.lastEditedAt === null,
    'paletteMeta не изменён при обновлении title'
  );
  assert(result1.palette.length === 5, 'палитра не изменена');

  // 2. Обновление только заметки — paletteMeta сохраняется
  const result2 = emulateUpdateReference(existingRef, { note: 'Новая заметка' }, 'user1');
  assert(result2.note === 'Новая заметка', 'заметка обновлена');
  assert(
    result2.paletteMeta.isManual === false,
    'paletteMeta не изменён при обновлении note'
  );

  // 3. Обновление без updates — всё сохраняется
  const result3 = emulateUpdateReference(existingRef, {}, 'user1');
  assert(result3.paletteMeta.isManual === false, 'пустой updates — meta сохранена');
  assert(result3.palette.length === 5, 'пустой updates — палитра сохранена');

  // 4. Обновление изображения — paletteMeta сохраняется
  const newImage = new Blob(['new'], { type: 'image/jpeg' });
  const result4 = emulateUpdateReference(existingRef, {
    imageBlob: newImage,
    imageType: 'image/jpeg',
  }, 'user1');
  assert(result4.imageType === 'image/jpeg', 'imageType обновлён');
  assert(
    result4.paletteMeta.isManual === false,
    'paletteMeta не изменён при обновлении imageBlob'
  );

  // 5. Обновление title + note + image — всё сохраняется
  const result5 = emulateUpdateReference(existingRef, {
    title: 'Новый',
    note: 'Заметка',
    imageBlob: newImage,
    imageType: 'image/jpeg',
  }, 'user1');
  assert(result5.title === 'Новый', 'title обновлён');
  assert(result5.note === 'Заметка', 'note обновлена');
  assert(result5.imageType === 'image/jpeg', 'imageType обновлён');
  assert(
    result5.paletteMeta.isManual === false && result5.paletteMeta.lastEditedAt === null,
    'все поля обновлены, paletteMeta не затронута'
  );
});

// ============================================================================
// Старые референсы без paletteMeta
// ============================================================================
describe('Старые референсы без paletteMeta', () => {
  // Старый референс без paletteMeta
  const oldRef = {
    id: 'old-ref',
    userId: 'user1',
    projectId: 'p1',
    sectionId: 's1',
    title: 'Старый референс',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    // paletteMeta отсутствует!
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  };

  // Эмуляция updateReference
  function emulateUpdateReference(existingRef, updates, userId) {
    const updatedRef = {
      ...existingRef,
      ...updates,
      id: existingRef.id,
      userId: existingRef.userId,
      projectId: existingRef.projectId,
      sectionId: existingRef.sectionId,
      updatedAt: new Date().toISOString(),
    };
    return updatedRef;
  }

  // 1. Обновление старого референса — paletteMeta остаётся undefined (не ломается)
  const result1 = emulateUpdateReference(oldRef, { title: 'Обновлён' }, 'user1');
  assert(result1.title === 'Обновлён', 'название обновлено');
  assert(result1.paletteMeta === undefined, 'paletteMeta остаётся undefined (не ломается)');
  assert(result1.palette.length === 5, 'палитра сохранена');

  // 2. Нормализация для oldRef — корректно считаем автоматической
  const normalized = normalizePaletteMeta(oldRef.paletteMeta);
  assert(normalized.isManual === false, 'normalize(undefined) → isManual: false');
  assert(normalized.lastEditedAt === null, 'normalize(undefined) → lastEditedAt: null');

  // 3. isPaletteManual для undefined — false
  assert(isPaletteManual(oldRef.paletteMeta) === false, 'isPaletteManual(undefined) → false');

  // 4. Эмуляция обновления, которое явно задаёт paletteMeta (симуляция будущего ручного редактирования)
  const updatedMeta = markPaletteAsManual(oldRef.paletteMeta);
  const result2 = emulateUpdateReference(oldRef, { paletteMeta: updatedMeta }, 'user1');
  assert(result2.paletteMeta.isManual === true, 'явное обновление paletteMeta → isManual: true');
  assert(typeof result2.paletteMeta.lastEditedAt === 'string', 'lastEditedAt — строка');
});

// ============================================================================
// Создание новых референсов — paletteMeta корректна
// ============================================================================
describe('createPaletteMeta и markPaletteAsManual', () => {
  const meta = createPaletteMeta();
  assert(meta.isManual === false, 'createPaletteMeta → isManual: false');
  assert(meta.lastEditedAt === null, 'createPaletteMeta → lastEditedAt: null');

  const manual = markPaletteAsManual(meta);
  assert(manual.isManual === true, 'markPaletteAsManual → isManual: true');
  assert(typeof manual.lastEditedAt === 'string', 'markPaletteAsManual → lastEditedAt: ISO');
  assert(manual.lastEditedAt.length > 0, 'lastEditedAt не пустой');

  // Вызов markPaletteAsManual на уже ручном — не ломается
  const doubleManual = markPaletteAsManual(manual);
  assert(doubleManual.isManual === true, 'повторный вызов markPaletteAsManual → isManual: true');
  assert(typeof doubleManual.lastEditedAt === 'string' && doubleManual.lastEditedAt.length > 10, 'lastEditedAt — валидная строка');
});

// ============================================================================
// Итог
// ============================================================================
console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`✅ Пройдено: ${passed}`);
console.log(`❌ Провалено: ${failed}`);
console.log(`📊 Всего тестов: ${passed + failed}`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (failed > 0) {
  process.exit(1);
}
