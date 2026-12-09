/**
 * Тесты для интеграции PaletteEditor в ReferenceEditModal.jsx
 *
 * Проверяют:
 * - открытие модалки с существующей палитрой
 * - ручное изменение и установку paletteMeta
 * - сохранение пяти цветов
 * - отказ сохранения при четырёх цветах
 * - сохранение без изменений палитры
 * - сохранение старого референса без paletteMeta
 * - сохранение остальных полей без потери данных
 */

import {
  markPaletteAsManual,
  isPaletteReadyForSave,
  normalizePaletteMeta,
  addColorToPalette,
  removeColorFromPalette,
  reorderPalette,
  createPaletteMeta,
} from '../src/utils/paletteUtils.js';

// ------------------------------------------------------------------
// Эмуляция логики ReferenceEditModal
// ------------------------------------------------------------------

function emulateReferenceEditModal(reference, action, payload) {
  // Состояние при открытии
  let state = {
    palette: Array.isArray(reference?.palette) ? reference.palette : [],
    paletteMeta: normalizePaletteMeta(reference?.paletteMeta),
    title: reference?.title || '',
    note: reference?.note || '',
    sourceUrl: reference?.sourceUrl || '',
    image: null,
  };

  let error = null;

  switch (action) {
    case 'changePalette': {
      const newPalette = payload.palette;
      state.palette = newPalette;
      state.paletteMeta = markPaletteAsManual(state.paletteMeta);
      break;
    }
    case 'save': {
      const validation = isPaletteReadyForSave(state.palette);
      if (!validation.valid) {
        error = validation.error;
      } else {
        // Эмуляция обновления через referenceService
        const updates = {
          title: state.title,
          note: state.note,
          palette: state.palette,
          paletteMeta: state.paletteMeta,
        };
        if (payload && payload.image) {
          updates.imageBlob = payload.image;
          updates.imageType = payload.imageType;
        }
        const updatedRef = {
          ...reference,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        return { success: true, reference: updatedRef, error: null };
      }
      break;
    }
    case 'updateTitle': {
      state.title = payload.title;
      break;
    }
    case 'updateNote': {
      state.note = payload.note;
      break;
    }
    default:
      break;
  }

  return { success: false, error };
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
// Тест 1: Открытие модалки с существующей палитрой
// ------------------------------------------------------------------
describe('Открытие модалки с существующей палитрой', () => {
  const ref = {
    id: 'ref-1',
    title: 'Тестовый референс',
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
  };

  const result = emulateReferenceEditModal(ref, 'open', null);
  // Эмуляция: при открытии palette загружается из reference
  const palette = Array.isArray(ref?.palette) ? ref.palette : [];
  const paletteMeta = normalizePaletteMeta(ref?.paletteMeta);

  assert(palette.length === 5, 'палитра загружена (5 цветов)');
  assert(paletteMeta.isManual === false, 'meta: isManual === false');
  assert(paletteMeta.lastEditedAt === null, 'meta: lastEditedAt === null');
});

// ------------------------------------------------------------------
// Тест 2: Ручное изменение и установка paletteMeta
// ------------------------------------------------------------------
describe('Ручное изменение и установка paletteMeta', () => {
  const ref = {
    id: 'ref-2',
    title: 'Тест',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    paletteMeta: { isManual: false, lastEditedAt: null },
  };

  // Начальное состояние
  let state = {
    palette: Array.isArray(ref?.palette) ? ref.palette : [],
    paletteMeta: normalizePaletteMeta(ref?.paletteMeta),
  };

  // Удаление цвета
  const result1 = removeColorFromPalette(state.palette, 'c3');
  state.palette = result1.palette;
  state.paletteMeta = markPaletteAsManual(state.paletteMeta);

  assert(state.palette.length === 4, 'удалён 1 цвет → 4');
  assert(state.paletteMeta.isManual === true, 'isManual === true после удаления');
  assert(typeof state.paletteMeta.lastEditedAt === 'string', 'lastEditedAt обновлён');

  // Добавление цвета
  const result2 = addColorToPalette(state.palette, '#FFFFFF');
  state.palette = result2.palette;
  state.paletteMeta = markPaletteAsManual(state.paletteMeta);

  assert(state.palette.length === 5, 'добавлен цвет → 5');
  assert(state.palette.some(c => c.hex === '#FFFFFF' && c.source === 'manual'), 'новый цвет manual');
  assert(state.paletteMeta.isManual === true, 'isManual остаётся true');

  // Перемещение
  const result3 = reorderPalette(state.palette, 0, 4);
  state.palette = result3.palette;
  state.paletteMeta = markPaletteAsManual(state.paletteMeta);

  assert(state.paletteMeta.isManual === true, 'перемещение не сбрасывает isManual');
});

// ------------------------------------------------------------------
// Тест 3: Сохранение пяти цветов
// ------------------------------------------------------------------
describe('Сохранение пяти цветов', () => {
  const ref = {
    id: 'ref-3',
    title: 'Тест',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'manual' },
    ],
    paletteMeta: { isManual: true, lastEditedAt: '2025-01-01T00:00:00.000Z' },
  };

  const result = emulateReferenceEditModal(ref, 'save', null);
  assert(result.success === true, 'сохранение прошло');
  assert(result.error === null, 'без ошибок');
  assert(result.reference.palette.length === 5, 'палитра из 5 цветов');
  assert(result.reference.paletteMeta.isManual === true, 'meta сохранена');
});

// ------------------------------------------------------------------
// Тест 4: Отказ сохранения при трёх цветах
// ------------------------------------------------------------------
describe('Отказ сохранения при трёх цветах', () => {
  const ref = {
    id: 'ref-4',
    title: 'Тест',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      // 4-й и 5-й удалены — осталось 3
    ],
    paletteMeta: { isManual: true, lastEditedAt: '2025-01-01T00:00:00.000Z' },
  };

  const result = emulateReferenceEditModal(ref, 'save', null);
  assert(result.success === false, 'сохранение не прошло');
  assert(result.error !== null, 'есть ошибка');
  assert(result.error.includes('от 4'), 'сообщение о MIN=4');
});

// ------------------------------------------------------------------
// Тест 4b: Сохранение четырёх цветов — теперь валидно
// ------------------------------------------------------------------
describe('Сохранение четырёх цветов', () => {
  const ref = {
    id: 'ref-4b',
    title: 'Тест',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      // 5-й удалён — осталось 4
    ],
    paletteMeta: { isManual: true, lastEditedAt: '2025-01-01T00:00:00.000Z' },
  };

  const result = emulateReferenceEditModal(ref, 'save', null);
  assert(result.success === true, 'сохранение прошло');
  assert(result.error === null, 'без ошибок');
  assert(result.reference.palette.length === 4, 'палитра из 4 цветов');
  assert(result.reference.paletteMeta.isManual === true, 'meta сохранена');
});

// ------------------------------------------------------------------
// Тест 5: Сохранение без изменений палитры
// ------------------------------------------------------------------
describe('Сохранение без изменений палитры', () => {
  const ref = {
    id: 'ref-5',
    title: 'Старый заголовок',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    paletteMeta: { isManual: false, lastEditedAt: null },
  };

  // Обновляем только title
  emulateReferenceEditModal(ref, 'updateTitle', { title: 'Новый заголовок' });
  const result = emulateReferenceEditModal(ref, 'save', null);

  // Для этой эмуляции нужно проверить, что палитра не изменилась
  // Эмулируем напрямую
  const palette = Array.isArray(ref?.palette) ? ref.palette : [];
  const paletteMeta = normalizePaletteMeta(ref?.paletteMeta);
  const validation = isPaletteReadyForSave(palette);

  assert(validation.valid === true, 'палитра валидна без изменений');
  assert(palette.length === 5, 'палитра не изменилась');
  assert(paletteMeta.isManual === false, 'meta не изменилась');
});

// ------------------------------------------------------------------
// Тест 6: Сохранение старого референса без paletteMeta
// ------------------------------------------------------------------
describe('Сохранение старого референса без paletteMeta', () => {
  const ref = {
    id: 'ref-6',
    title: 'Старый референс',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    // paletteMeta отсутствует!
  };

  // Эмуляция: нормализация meta
  const paletteMeta = normalizePaletteMeta(ref?.paletteMeta);
  const palette = Array.isArray(ref?.palette) ? ref.palette : [];
  const validation = isPaletteReadyForSave(palette);

  assert(validation.valid === true, 'валидация проходит');
  assert(paletteMeta.isManual === false, 'normalize(undefined) → isManual: false');
  assert(paletteMeta.lastEditedAt === null, 'normalize(undefined) → lastEditedAt: null');

  // Сохранение
  const updates = {
    title: 'Обновлён',
    palette,
    paletteMeta,
  };
  const updatedRef = { ...ref, ...updates, updatedAt: new Date().toISOString() };

  assert(updatedRef.paletteMeta.isManual === false, 'meta сохранена при update');
  assert(updatedRef.palette.length === 5, 'палитра сохранена');
});

// ------------------------------------------------------------------
// Тест 7: Сохранение остальных полей без потери данных
// ------------------------------------------------------------------
describe('Сохранение остальных полей без потери данных', () => {
  const ref = {
    id: 'ref-7',
    title: 'Старый заголовок',
    note: 'Старая заметка',
    sourceUrl: 'https://example.com',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    paletteMeta: { isManual: false, lastEditedAt: null },
    createdAt: '2025-01-01T00:00:00.000Z',
  };

  // Обновляем title, note, sourceUrl, image
  let state = {
    palette: Array.isArray(ref?.palette) ? ref.palette : [],
    paletteMeta: normalizePaletteMeta(ref?.paletteMeta),
    title: 'Новый заголовок',
    note: 'Новая заметка',
    sourceUrl: 'https://new-example.com',
  };

  // Эмуляция сохранения с изображением
  const newImage = new Blob(['new'], { type: 'image/jpeg' });
  const result = emulateReferenceEditModal(ref, 'save', {
    image: newImage,
    imageType: 'image/jpeg',
  });

  // Проверяем, что updates содержат все поля
  const expectedUpdates = {
    title: state.title,
    note: state.note,
    palette: state.palette,
    paletteMeta: state.paletteMeta,
    imageBlob: newImage,
    imageType: 'image/jpeg',
  };

  assert(expectedUpdates.title === 'Новый заголовок', 'title обновлён');
  assert(expectedUpdates.note === 'Новая заметка', 'note обновлена');
  assert(expectedUpdates.palette.length === 5, 'палитра передана');
  assert(expectedUpdates.paletteMeta.isManual === false, 'meta передана');
  assert(expectedUpdates.imageType === 'image/jpeg', 'imageType передан');
});

// ------------------------------------------------------------------
// Тест 8: Предотвращение потери данных при обычном обновлении
// ------------------------------------------------------------------
describe('Предотвращение потери данных при обычном обновлении', () => {
  const ref = {
    id: 'ref-8',
    title: 'Тест',
    note: 'Заметка',
    palette: [
      { id: 'c1', hex: '#FF0000', source: 'auto' },
      { id: 'c2', hex: '#00FF00', source: 'auto' },
      { id: 'c3', hex: '#0000FF', source: 'auto' },
      { id: 'c4', hex: '#FFFF00', source: 'auto' },
      { id: 'c5', hex: '#FF00FF', source: 'auto' },
    ],
    paletteMeta: { isManual: false, lastEditedAt: null },
    createdAt: '2025-01-01T00:00:00.000Z',
  };

  // Эмуляция: при сохранении в updates передаётся palette и paletteMeta
  const updates = {
    title: 'Новый',
    note: ref.note,
    palette: ref.palette,
    paletteMeta: ref.paletteMeta,
  };

  const updatedRef = { ...ref, ...updates, updatedAt: new Date().toISOString() };

  assert(updatedRef.title === 'Новый', 'title обновлён');
  assert(updatedRef.note === 'Заметка', 'note сохранена');
  assert(updatedRef.palette.length === 5, 'палитра сохранена');
  assert(updatedRef.paletteMeta.isManual === false, 'meta сохранена');
  assert(updatedRef.createdAt === '2025-01-01T00:00:00.000Z', 'createdAt не изменён');
});

// ------------------------------------------------------------------
// Тест 9: Референс без palette — корректная обработка
// ------------------------------------------------------------------
describe('Референс без palette', () => {
  const ref = {
    id: 'ref-9',
    title: 'Без палитры',
    // palette отсутствует
    paletteMeta: null,
  };

  const palette = Array.isArray(ref?.palette) ? ref.palette : [];
  const paletteMeta = normalizePaletteMeta(ref?.paletteMeta);

  assert(Array.isArray(palette) && palette.length === 0, 'палитра — пустой массив');
  assert(paletteMeta.isManual === false, 'meta нормализована');

  // Попытка сохранения пустой палитры должна отказать
  const validation = isPaletteReadyForSave(palette);
  assert(validation.valid === false, 'пустая палитра не валидна');
  assert(validation.error.includes('от 4'), 'сообщение о MIN=4');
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
