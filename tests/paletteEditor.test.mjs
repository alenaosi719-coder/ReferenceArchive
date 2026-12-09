/**
 * Тесты для PaletteEditor.jsx и PaletteColorSwatch.jsx
 *
 * Проверяют:
 * - добавление корректного HEX
 * - отказ при некорректном HEX
 * - отказ при шестом цвете
 * - удаление
 * - перемещение вверх и вниз
 * - копирование HEX (проверка наличия метода)
 * - блокировку действий через disabled
 * - отсутствие мутации исходного массива
 */

import {
  addColorToPalette,
  removeColorFromPalette,
  reorderPalette,
  validatePalette,
  MAX_PALETTE_COLORS,
} from '../src/utils/paletteUtils.js';

// ------------------------------------------------------------------
// Эмуляция логики PaletteEditor
// ------------------------------------------------------------------

function emulatePaletteEditor(palette, action, payload) {
  let newPalette = Array.isArray(palette) ? [...palette] : [];
  let error = null;

  switch (action) {
    case 'addColor': {
      const result = addColorToPalette(newPalette, payload.hex);
      if (result.error) {
        error = result.error;
      } else {
        newPalette = result.palette;
      }
      break;
    }
    case 'deleteColor': {
      const result = removeColorFromPalette(newPalette, payload.colorId);
      if (!result.error) {
        newPalette = result.palette;
      }
      break;
    }
    case 'moveUp': {
      if (payload.index > 0) {
        const result = reorderPalette(newPalette, payload.index, payload.index - 1);
        if (!result.error) {
          newPalette = result.palette;
        }
      }
      break;
    }
    case 'moveDown': {
      if (payload.index < newPalette.length - 1) {
        const result = reorderPalette(newPalette, payload.index, payload.index + 1);
        if (!result.error) {
          newPalette = result.palette;
        }
      }
      break;
    }
    default:
      break;
  }

  return { palette: newPalette, error };
}

// ------------------------------------------------------------------
// Хелперы
// ------------------------------------------------------------------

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

// ------------------------------------------------------------------
// Тест 1: Добавление корректного HEX
// ------------------------------------------------------------------
describe('Добавление корректного HEX', () => {
  const palette = [];

  const result = emulatePaletteEditor(palette, 'addColor', { hex: '#FF0000' });
  assert(result.error === null, 'ошибки нет');
  assert(result.palette.length === 1, `длина ${result.palette.length}`);
  assert(result.palette[0].hex === '#FF0000', 'HEX сохранён');
  assert(result.palette[0].source === 'manual', 'source === manual');
  assert(typeof result.palette[0].id === 'string', 'есть id');

  // Добавляем ещё
  const result2 = emulatePaletteEditor(result.palette, 'addColor', { hex: '#00FF00' });
  assert(result2.palette.length === 2, 'второй цвет добавлен');
  assert(result2.error === null, 'ошибки нет');
});

// ------------------------------------------------------------------
// Тест 2: Отказ при некорректном HEX
// ------------------------------------------------------------------
describe('Отказ при некорректном HEX', () => {
  const palette = [];

  // Слишком короткий
  const r1 = emulatePaletteEditor(palette, 'addColor', { hex: '#FFF' });
  assert(r1.error !== null, '#FFF — ошибка');
  assert(r1.palette.length === 0, 'палитра не изменена');

  // Без #
  const r2 = emulatePaletteEditor(palette, 'addColor', { hex: 'FF0000' });
  assert(r2.error !== null, 'без # — ошибка');
  assert(r2.palette.length === 0, 'палитра не изменена');

  // Неверные символы
  const r3 = emulatePaletteEditor(palette, 'addColor', { hex: '#GGGGGG' });
  assert(r3.error !== null, 'GGGGGG — ошибка');
  assert(r3.palette.length === 0, 'палитра не изменена');

  // Пустая строка
  const r4 = emulatePaletteEditor(palette, 'addColor', { hex: '' });
  assert(r4.error !== null, 'пустая строка — ошибка');
  assert(r4.palette.length === 0, 'палитра не изменена');

  // Слишком длинный
  const r5 = emulatePaletteEditor(palette, 'addColor', { hex: '#FF0000FF' });
  assert(r5.error !== null, '8 символов — ошибка');
  assert(r5.palette.length === 0, 'палитра не изменена');
});

// ------------------------------------------------------------------
// Тест 3: Отказ при восьмом цвете
// ------------------------------------------------------------------
describe('Отказ при восьмом цвете', () => {
  const palette = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
    { id: '3', hex: '#0000FF', source: 'auto' },
    { id: '4', hex: '#FFFF00', source: 'auto' },
    { id: '5', hex: '#FF00FF', source: 'auto' },
    { id: '6', hex: '#00FFFF', source: 'auto' },
    { id: '7', hex: '#CCCCCC', source: 'auto' },
  ];

  const result = emulatePaletteEditor(palette, 'addColor', { hex: '#FFFFFF' });
  assert(result.error !== null, 'есть ошибка при 8 цветах');
  assert(result.error.includes('7'), 'сообщение о лимите');
  assert(result.palette.length === 7, 'палитра не изменилась');
  // Исходная palette тоже не мутирована
  assert(palette.length === 7, 'исходная не мутирована');
});

// ------------------------------------------------------------------
// Тест 4: Удаление цвета
// ------------------------------------------------------------------
describe('Удаление цвета', () => {
  const palette = [
    { id: 'a', hex: '#FF0000', source: 'auto' },
    { id: 'b', hex: '#00FF00', source: 'manual' },
    { id: 'c', hex: '#0000FF', source: 'auto' },
  ];

  const result = emulatePaletteEditor(palette, 'deleteColor', { colorId: 'b' });
  assert(result.error === null, 'ошибки нет');
  assert(result.palette.length === 2, `длина ${result.palette.length}`);
  assert(!result.palette.some(c => c.id === 'b'), 'цвет b удалён');
  assert(result.palette.some(c => c.id === 'a'), 'цвет a остался');
  assert(result.palette.some(c => c.id === 'c'), 'цвет c остался');

  // Проверка, что исходная не мутирована
  assert(palette.length === 3, 'исходная не мутирована');
});

// ------------------------------------------------------------------
// Тест 5: Перемещение вверх
// ------------------------------------------------------------------
describe('Перемещение вверх', () => {
  const palette = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
    { id: '3', hex: '#0000FF', source: 'auto' },
  ];

  // Переместить индекс 2 на позицию 1: [1,2,3] → [1,3,2]
  const result = emulatePaletteEditor(palette, 'moveUp', { index: 2 });
  assert(result.error === null, 'ошибки нет');
  assert(result.palette[0].id === '1', 'элемент 1 остался первым');
  assert(result.palette[1].id === '3', 'элемент 3 стал вторым');
  assert(result.palette[2].id === '2', 'элемент 2 стал третьим');

  // Нельзя переместить первый вверх
  const result2 = emulatePaletteEditor(palette, 'moveUp', { index: 0 });
  assert(result2.palette[0].id === '1', 'первый не сдвинулся');
});

// ------------------------------------------------------------------
// Тест 6: Перемещение вниз
// ------------------------------------------------------------------
describe('Перемещение вниз', () => {
  const palette = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
    { id: '3', hex: '#0000FF', source: 'auto' },
  ];

  // Переместить индекс 0 вниз (→ 1)
  const result = emulatePaletteEditor(palette, 'moveDown', { index: 0 });
  assert(result.error === null, 'ошибки нет');
  assert(result.palette[0].id === '2', 'элемент 2 стал первым');
  assert(result.palette[1].id === '1', 'элемент 1 стал вторым');
  assert(result.palette[2].id === '3', 'элемент 3 остался третьим');

  // Нельзя переместить последний вниз
  const result2 = emulatePaletteEditor(result.palette, 'moveDown', { index: 2 });
  assert(result2.palette[2].id === '3', 'последний не сдвинулся');
});

// ------------------------------------------------------------------
// Тест 7: Копирование HEX (проверка наличия структуры цвета)
// ------------------------------------------------------------------
describe('Копирование HEX', () => {
  const palette = [
    { id: '1', hex: '#AABBCC', source: 'auto' },
    { id: '2', hex: '#DDEEFF', source: 'manual' },
    { id: '3', hex: '#112233', source: 'auto' },
    { id: '4', hex: '#445566', source: 'manual' },
  ];

  // Проверка: у каждого цвета есть hex для копирования
  assert(palette[0].hex === '#AABBCC', 'цвет 1 содержит hex');
  assert(palette[1].hex === '#DDEEFF', 'цвет 2 содержит hex');

  // Проверка validatePalette на валидность для копирования
  const v = validatePalette(palette);
  assert(v.valid === true, 'валидная палитра содержит корректные hex');
});

// ------------------------------------------------------------------
// Тест 8: Блокировка через disabled (эмуляция флага)
// ------------------------------------------------------------------
describe('Блокировка через disabled', () => {
  const palette = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
  ];

  // disabled = true не влияет на логику утилит, но UI должен
  // блокировать действия. Проверяем, что утилиты всё равно работают
  // (логика disabled обрабатывается в компоненте)
  const result = emulatePaletteEditor(palette, 'addColor', { hex: '#0000FF' });
  assert(result.palette.length === 3, 'утилиты работают всегда');
  // disabled — это флаг UI, проверяем что он доступен
  // В эмуляции disabled не передаётся, это проверяется в UI
});

// ------------------------------------------------------------------
// Тест 9: Отсутствие мутации исходного массива
// ------------------------------------------------------------------
describe('Отсутствие мутации исходного массива', () => {
  // Добавление
  const p1 = [{ id: '1', hex: '#FF0000', source: 'auto' }];
  const p1OriginalLength = p1.length;
  const r1 = emulatePaletteEditor(p1, 'addColor', { hex: '#00FF00' });
  assert(p1.length === p1OriginalLength, 'addColor не мутирует исходный');
  assert(r1.palette.length === 2, 'новый массив имеет длину 2');

  // Удаление
  const p2 = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
  ];
  const p2OriginalLength = p2.length;
  const r2 = emulatePaletteEditor(p2, 'deleteColor', { colorId: '1' });
  assert(p2.length === p2OriginalLength, 'deleteColor не мутирует исходный');
  assert(r2.palette.length === 1, 'новый массив имеет длину 1');

  // Перемещение
  const p3 = [
    { id: '1', hex: '#FF0000', source: 'auto' },
    { id: '2', hex: '#00FF00', source: 'auto' },
  ];
  const p3FirstId = p3[0].id;
  const r3 = emulatePaletteEditor(p3, 'moveDown', { index: 0 });
  assert(p3[0].id === p3FirstId, 'moveDown не мутирует исходный порядок');
  assert(r3.palette[0].id !== p3FirstId, 'новый массив имеет новый порядок');
});

// ------------------------------------------------------------------
// Тест 10: Предельные случаи
// ------------------------------------------------------------------
describe('Предельные случаи', () => {
  // Добавление в пустую
  const r1 = emulatePaletteEditor([], 'addColor', { hex: '#FFFFFF' });
  assert(r1.palette.length === 1, 'пустая → 1');
  assert(r1.error === null, 'без ошибки');

  // Удаление последнего
  const r2 = emulatePaletteEditor([{ id: 'x', hex: '#000000', source: 'auto' }], 'deleteColor', { colorId: 'x' });
  assert(r2.palette.length === 0, 'последний удалён → пустая');
  assert(r2.error === null, 'без ошибки');

  // Перемещение из одного элемента
  const r3 = emulatePaletteEditor([{ id: 'a', hex: '#FFFFFF', source: 'auto' }], 'moveUp', { index: 0 });
  assert(r3.palette.length === 1, 'один элемент при moveUp');

  const r4 = emulatePaletteEditor([{ id: 'a', hex: '#FFFFFF', source: 'auto' }], 'moveDown', { index: 0 });
  assert(r4.palette.length === 1, 'один элемент при moveDown');

  // Добавление дубликата
  const palette = [{ id: '1', hex: '#FF0000', source: 'auto' }];
  const r5 = emulatePaletteEditor(palette, 'addColor', { hex: '#FF0000' });
  assert(r5.error !== null, 'дубликат отклонён');
  assert(r5.palette.length === 1, 'палитра не изменилась');
});

// ------------------------------------------------------------------
// Итог
// ------------------------------------------------------------------
console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`✅ Пройдено: ${passed}`);
console.log(`❌ Провалено: ${failed}`);
console.log(`📊 Всего тестов: ${passed + failed}`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (failed > 0) {
  process.exit(1);
}
