/**
 * Тесты для paletteUtils.js — этап 1 (подготовка логики ручного редактирования).
 * Запуск: node tests/paletteUtils.test.mjs
 */

import {
  addColorToPalette,
  removeColorFromPalette,
  reorderPalette,
  validatePalette,
  isPaletteReadyForSave,
  createPaletteMeta,
  markPaletteAsManual,
  resetPaletteMetaToAuto,
  isPaletteManual,
  normalizePaletteMeta,
  hasManualColors,
  createManualColor,
  MAX_PALETTE_COLORS,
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
// Тест 1: Создание цветов
// ============================================================================
describe('Создание цветов', () => {
  const color = createManualColor('#aabbcc');
  assert(color.source === 'manual', 'source === "manual"');
  assert(color.hex === '#AABBCC', 'hex.toUpperCase() — верхний регистр');
  assert(typeof color.id === 'string' && color.id.length > 0, 'id существует');

  const color2 = createManualColor('#ff0000');
  assert(color.id !== color2.id, 'каждый цвет получает уникальный id');
});

// ============================================================================
// Тест 2: Добавление цвета
// ============================================================================
describe('Добавление цвета', () => {
  const base = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
    { id: '3', hex: '#0000FF', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'auto' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
    { id: '6', hex: '#00FFFF', source: 'auto' },
  ];

  // Нормальное добавление (осталось место)
  const result1 = addColorToPalette(base, '#000000');
  assert(result1.error === null, 'ошибки нет');
  assert(result1.palette.length === 7, `длина ${result1.palette.length} (ожидалось 7)`);
  assert(
    result1.palette.some(c => c.hex === '#000000' && c.source === 'manual'),
    'добавлен цвет с source === "manual"'
  );

  // Добавление на полной палитре
  const full = result1.palette;
  const result2 = addColorToPalette(full, '#FFFFFF');
  assert(result2.error !== null, 'есть ошибка при лимите');
  assert(result2.error.includes('содержит 7 цветов'), 'сообщение о лимите');
  assert(result2.palette.length === 7, 'палитра не изменилась');

  // Дубликат
  const result3 = addColorToPalette(base, '#FF0000');
  assert(result3.error !== null, 'есть ошибка при дубликате');
  assert(result3.error.includes('уже есть'), 'сообщение о дубликате');

  // Неверный HEX
  const result4 = addColorToPalette(base, 'ZZZZZZ');
  assert(result4.error !== null, 'есть ошибка при неверном HEX');
  assert(result4.error.includes('HEX'), 'сообщение о HEX');

  // Мутирует ли исходную?
  assert(base.length === 6, 'исходная палитра не мутирована');
});

// ============================================================================
// Тест 3: Удаление цвета
// ============================================================================
describe('Удаление цвета', () => {
  const palette = [
    { id: 'a', hex: '#FF0000', source: 'auto' },
    { id: 'b', hex: '#00FF00', source: 'manual' },
    { id: 'c', hex: '#0000FF', source: 'auto' },
  ];

  const result = removeColorFromPalette(palette, 'b');
  assert(result.error === null, 'ошибки нет');
  assert(result.palette.length === 2, `длина ${result.palette.length} (ожидалось 2)`);
  assert(!result.palette.some(c => c.id === 'b'), 'цвет удалён');
  assert(palette.length === 3, 'исходная не мутирована');

  // Удаление несуществующего
  const result2 = removeColorFromPalette(palette, 'nonexistent');
  assert(result2.error === null, 'ошибки нет при удалении несуществующего');
  assert(result2.palette.length === 3, 'длина не изменилась');

  // Удаление из пустой
  const result3 = removeColorFromPalette([], 'any');
  assert(result3.palette.length === 0, 'пустая палитра остаётся пустой');
});

// ============================================================================
// Тест 4: Перестановка
// ============================================================================
describe('Перестановка', () => {
  const palette = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
    { id: '3', hex: '#0000FF', source: 'auto' },
  ];

  const result = reorderPalette(palette, 0, 2);
  assert(result.error === null, 'ошибки нет');
  // Перемещаем элемент с индекса 0 на индекс 2: [1,2,3] → [2,3,1]
  assert(result.palette[0].id === '2', 'элемент с индекса 1 стал первым');
  assert(result.palette[1].id === '3', 'элемент с индекса 2 стал вторым');
  assert(result.palette[2].id === '1', 'элемент с индекса 0 стал последним');
  assert(palette.length === 3, 'исходная не мутирована');

  // Неверные индексы
  const result2 = reorderPalette(palette, -1, 2);
  assert(result2.error !== null, 'есть ошибка при отрицательном индексе');

  const result3 = reorderPalette(palette, 0, 10);
  assert(result3.error !== null, 'есть ошибка при индексе > длины');

  // fromIndex === toIndex
  const result4 = reorderPalette(palette, 1, 1);
  assert(result4.error === null, 'нет ошибки при одинаковых индексах');
});

// ============================================================================
// Тест 5: Валидация палитры
// ============================================================================
describe('Валидация палитры', () => {
  // Валидная
  const valid = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'manual' },
    { id: '3', hex: '#0000FF', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'manual' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
    { id: '6', hex: '#00FFFF', source: 'manual' },
    { id: '7', hex: '#FFFFFF', source: 'auto' },
  ];
  const r1 = validatePalette(valid);
  assert(r1.valid === true, 'валидная палитра проходит');

  // Пустая
  const r2 = validatePalette([]);
  assert(r2.valid === false, 'пустая не проходит');
  assert(r2.error.includes('Минимум'), 'сообщение о Минимум');

  // Слишком много
  const tooMany = [...valid, { id: '8', hex: '#CCCCCC', source: 'auto' }];
  const r3 = validatePalette(tooMany);
  assert(r3.valid === false, '8 цветов не проходит');
  assert(r3.error.includes('Максимум'), 'сообщение о максимуме');

  // Дубликат HEX
  const dupHex = [
    ...valid.slice(0, 2),
    { id: 'dup', hex: '#FF0000', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'auto' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
  ];
  const r4 = validatePalette(dupHex);
  assert(r4.valid === false, 'дубликат HEX не проходит');
  assert(r4.error.includes('дубликат цвета'), 'сообщение о дубликате цвета');

  // Дубликат ID
  const dupId = [
    { id: 'same', hex: '#FF0000', source: 'auto' },
    { id: 'same', hex: '#00FF00', source: 'manual' },
    { id: '3', hex: '#0000FF', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'manual' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
  ];
  const r5 = validatePalette(dupId);
  assert(r5.valid === false, 'дубликат ID не проходит');
  assert(r5.error.includes('дубликат id'), 'сообщение о дубликате ID');

  // Неверный HEX
  const badHex = valid.map(c => ({ ...c, hex: 'ZZZZZZ' }));
  const r6 = validatePalette(badHex);
  assert(r6.valid === false, 'неверный HEX не проходит');

  // Неверный source
  const badSource = valid.map(c => ({ ...c, source: 'unknown' }));
  const r7 = validatePalette(badSource);
  assert(r7.valid === false, 'неверный source не проходит');

  // null в массиве
  const withNull = [null, ...valid.slice(1)];
  const r8 = validatePalette(withNull);
  assert(r8.valid === false, 'null в массиве не проходит');
});

// ============================================================================
// Тест 6: Проверка готовности к сохранению
// ============================================================================
describe('Готовность к сохранению', () => {
  // Ровно 7 цветов — проходит
  const fullValid = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'manual' },
    { id: '3', hex: '#0000FF', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'manual' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
    { id: '6', hex: '#00FFFF', source: 'manual' },
    { id: '7', hex: '#FFFFFF', source: 'auto' },
  ];
  const r1 = isPaletteReadyForSave(fullValid);
  assert(r1.valid === true, '7 цветов — проходит');

  // Ровно 6 цветов — проходит
  const only6 = fullValid.slice(0, 6);
  const r2 = isPaletteReadyForSave(only6);
  assert(r2.valid === true, '6 цветов — проходит');

  // Ровно 5 цветов — проходит
  const only5 = fullValid.slice(0, 5);
  const r3 = isPaletteReadyForSave(only5);
  assert(r3.valid === true, '5 цветов — проходит');

  // Ровно 4 цвета — проходит (MIN=4)
  const only4 = fullValid.slice(0, 4);
  const r4 = isPaletteReadyForSave(only4);
  assert(r4.valid === true, '4 цвета — проходит (MIN=4)');

  // 3 цвета — не проходит (меньше MIN)
  const only3 = fullValid.slice(0, 3);
  const r5 = isPaletteReadyForSave(only3);
  assert(r5.valid === false, '3 цвета — не проходит');
  assert(r5.error.includes('от 4'), 'сообщение о MIN=4');

  // Пустая — не проходит
  const empty = [];
  const r6 = isPaletteReadyForSave(empty);
  assert(r6.valid === false, 'пустая — не проходит');

  // Не массив — не проходит
  const notArray = null;
  const r7 = isPaletteReadyForSave(notArray);
  assert(r7.valid === false, 'null — не проходит');

  // 8 цветов — не проходит (больше MAX)
  const eightColors = [...fullValid, { id: '8', hex: '#CCCCCC', source: 'auto' }];
  const r8 = isPaletteReadyForSave(eightColors);
  assert(r8.valid === false, '8 цветов — не проходит');
  assert(r8.error.includes('до 7'), 'сообщение о MAX=7');
});

// ============================================================================
// Тест 7: Метаданные палитры
// ============================================================================
describe('Метаданные палитры', () => {
  // Создание
  const meta = createPaletteMeta();
  assert(meta.isManual === false, 'isManual === false');
  assert(meta.lastEditedAt === null, 'lastEditedAt === null');

  // Пометка как ручная
  const manual = markPaletteAsManual(meta);
  assert(manual.isManual === true, 'isManual === true');
  assert(typeof manual.lastEditedAt === 'string' && manual.lastEditedAt.length > 0, 'lastEditedAt — ISO строка');

  // Сброс
  const reset = resetPaletteMetaToAuto(manual);
  assert(reset.isManual === false, 'сброс isManual === false');
  assert(reset.lastEditedAt === null, 'сброс lastEditedAt === null');

  // isPaletteManual — старые референсы
  assert(isPaletteManual(undefined) === false, 'undefined — автоматическая');
  assert(isPaletteManual(null) === false, 'null — автоматическая');
  assert(isPaletteManual({}) === false, 'пустой объект — автоматическая');
  assert(isPaletteManual({ isManual: false }) === false, 'isManual: false');
  assert(isPaletteManual({ isManual: true }) === true, 'isManual: true');

  // normalizePaletteMeta
  const norm1 = normalizePaletteMeta(undefined);
  assert(norm1.isManual === false, 'normalize(undefined) — дефолт');

  const norm2 = normalizePaletteMeta({ isManual: true, lastEditedAt: '2025-01-01T00:00:00.000Z' });
  assert(norm2.isManual === true, 'normalize(валидный) — сохраняет');
  assert(norm2.lastEditedAt === '2025-01-01T00:00:00.000Z', 'normalize сохраняет lastEditedAt');

  const norm3 = normalizePaletteMeta({ isManual: true, lastEditedAt: 12345 });
  assert(norm3.lastEditedAt === null, 'неверный lastEditedAt → null');
});

// ============================================================================
// Тест 8: hasManualColors
// ============================================================================
describe('hasManualColors', () => {
  const allAuto = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
    { id: '3', hex: '#0000FF', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'auto' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
    { id: '6', hex: '#00FFFF', source: 'auto' },
    { id: '7', hex: '#FFFFFF', source: 'auto' },
  ];
  assert(hasManualColors(allAuto) === false, 'все auto — false');

  const oneManual = [
    ...allAuto.slice(0, 6),
    { id: '7', hex: '#FFFFFF', source: 'manual' },
  ];
  assert(hasManualColors(oneManual) === true, 'один manual — true');

  assert(hasManualColors(null) === false, 'null — false');
  assert(hasManualColors([]) === false, 'пустая — false');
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
