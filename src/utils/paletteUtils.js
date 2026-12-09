/**
 * Утилиты для работы с цветовыми палитрами.
 * ARCHITECTURE.md §9
 *
 * Извлекают ровно 5 характерных цветов из изображения с помощью Canvas API
 * и k-means кластеризации.
 */

/**
 * Размер canvas для анализа (пиксели).
 * Достаточно мало для производительности, достаточно велико для точности.
 */
const ANALYSIS_SIZE = 50;

/**
 * Количество цветов для извлечения.
 */
const TARGET_COLOR_COUNT = 5;

/**
 * Минимальный порог альфа-канала (0–255).
 * Пиксели ниже этого порога считаются прозрачными и игнорируются.
 */
const ALPHA_THRESHOLD = 1;

/**
 * Генерирует уникальный ID для цвета.
 * @returns {string}
 */
function generateColorId() {
  return crypto.randomUUID();
}

/**
 * Преобразует RGB в HEX-строку.
 * @param {number} r — 0–255
 * @param {number} g — 0–255
 * @param {number} b — 0–255
 * @returns {string}
 */
function rgbToHex(r, g, b) {
  const toHex = (n) => {
    const hex = Math.round(n).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Преобразует HEX в RGB.
 * @param {string} hex — "#AABBCC"
 * @returns {{r: number, g: number, b: number}}
 */
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

/**
 * Евклидово расстояние между двумя цветами в RGB-пространстве.
 * @param {{r: number, g: number, b: number}} a
 * @param {{r: number, g: number, b: number}} b
 * @returns {number}
 */
function colorDistance(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Загружает изображение из Blob.
 * @param {Blob} blob
 * @returns {Promise<HTMLImageElement>}
 */
function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось загрузить изображение для анализа палитры'));
    };

    img.src = url;
  });
}

/**
 * Извлекает уникальные неповторяющиеся пиксели из canvas.
 * @param {HTMLCanvasElement} canvas
 * @returns {Array<{r: number, g: number, b: number}>}
 */
function extractUniquePixels(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const pixelMap = new Map();

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];

    // Пропускаем прозрачные пиксели
    if (alpha < ALPHA_THRESHOLD) {
      continue;
    }

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const key = `${r},${g},${b}`;
    if (!pixelMap.has(key)) {
      pixelMap.set(key, { r, g, b, count: 0 });
    }
    pixelMap.get(key).count += 1;
  }

  return Array.from(pixelMap.values());
}

/**
 * Инициализирует центроиды для k-means.
 * Использует метод k-means++ для лучшей инициализации.
 * @param {Array<{r: number, g: number, b: number, count: number}>} pixels
 * @param {number} k — количество кластеров
 * @returns {Array<{r: number, g: number, b: number}>}
 */
function initializeCentroids(pixels, k) {
  const centroids = [];

  // Первый центроид — случайный пиксель
  const firstIndex = Math.floor(Math.random() * pixels.length);
  centroids.push({ ...pixels[firstIndex] });

  for (let i = 1; i < k; i++) {
    if (pixels.length === 0) break;

    // Вычисляем расстояния до ближайшего центроида для каждого пикселя
    const distances = pixels.map((pixel) => {
      let minDist = Infinity;
      for (const centroid of centroids) {
        const dist = colorDistance(pixel, centroid);
        if (dist < minDist) {
          minDist = dist;
        }
      }
      return minDist * minDist; // Квадрат расстояния
    });

    // Сумма квадратов расстояний
    const totalDistance = distances.reduce((sum, d) => sum + d, 0);

    if (totalDistance === 0) {
      // Все пиксели одинаковые
      centroids.push({ ...pixels[0] });
      continue;
    }

    // Случайный выбор следующего центроида с вероятностью, пропорциональной квадрату расстояния
    let random = Math.random() * totalDistance;
    for (let j = 0; j < pixels.length; j++) {
      random -= distances[j];
      if (random <= 0) {
        centroids.push({ ...pixels[j] });
        break;
      }
    }

    // Если по какой-то причине не выбрали (редко)
    if (centroids.length <= i) {
      centroids.push({ ...pixels[Math.floor(Math.random() * pixels.length)] });
    }
  }

  return centroids.map(({ r, g, b }) => ({ r, g, b }));
}

/**
 * Выполняет одну итерацию k-means.
 * @param {Array<{r: number, g: number, b: number, count: number}>} pixels
 * @param {Array<{r: number, g: number, b: number}>} centroids
 * @returns {Array<{r: number, g: number, b: number}>} — новые центроиды
 */
function kMeansIteration(pixels, centroids) {
  // Кластеры: индекс -> { sumR, sumG, sumB, count }
  const clusters = centroids.map(() => ({ sumR: 0, sumG: 0, sumB: 0, count: 0 }));

  for (const pixel of pixels) {
    // Находим ближайший центроид
    let minDist = Infinity;
    let clusterIndex = 0;

    for (let i = 0; i < centroids.length; i++) {
      const dist = colorDistance(pixel, centroids[i]);
      if (dist < minDist) {
        minDist = dist;
        clusterIndex = i;
      }
    }

    clusters[clusterIndex].sumR += pixel.r * pixel.count;
    clusters[clusterIndex].sumG += pixel.g * pixel.count;
    clusters[clusterIndex].sumB += pixel.b * pixel.count;
    clusters[clusterIndex].count += pixel.count;
  }

  // Обновляем центроиды
  return clusters.map(({ sumR, sumG, sumB }) => ({
    r: sumR / Math.max(sumR > 0 ? 1 : 1, clusters[0].count || 1),
    g: sumG / Math.max(sumG > 0 ? 1 : 1, clusters[1].count || 1),
    b: sumB / Math.max(sumB > 0 ? 1 : 1, clusters[2].count || 1),
  }));
}

/**
 * Корректная итерация k-means с весами (count).
 * @param {Array<{r: number, g: number, b: number, count: number}>} pixels
 * @param {Array<{r: number, g: number, b: number}>} centroids
 * @param {number} iterations
 * @returns {Array<{r: number, g: number, b: number}>}
 */
function runKMeans(pixels, centroids, iterations = 10) {
  let currentCentroids = centroids.map((c) => ({ ...c }));

  for (let i = 0; i < iterations; i++) {
    // Назначаем пиксели кластерам
    const clusters = currentCentroids.map(() => ({ sumR: 0, sumG: 0, sumB: 0, count: 0 }));

    for (const pixel of pixels) {
      let minDist = Infinity;
      let clusterIndex = 0;

      for (let j = 0; j < currentCentroids.length; j++) {
        const dist = colorDistance(pixel, currentCentroids[j]);
        if (dist < minDist) {
          minDist = dist;
          clusterIndex = j;
        }
      }

      clusters[clusterIndex].sumR += pixel.r * pixel.count;
      clusters[clusterIndex].sumG += pixel.g * pixel.count;
      clusters[clusterIndex].sumB += pixel.b * pixel.count;
      clusters[clusterIndex].count += pixel.count;
    }

    // Обновляем центроиды
    const newCentroids = clusters.map(({ sumR, sumG, sumB, count }) => ({
      r: count > 0 ? sumR / count : currentCentroids[0].r,
      g: count > 0 ? sumG / count : currentCentroids[0].g,
      b: count > 0 ? sumB / count : currentCentroids[0].b,
    }));

    // Проверка сходимости
    let converged = true;
    for (let j = 0; j < currentCentroids.length; j++) {
      if (
        Math.abs(newCentroids[j].r - currentCentroids[j].r) > 0.1 ||
        Math.abs(newCentroids[j].g - currentCentroids[j].g) > 0.1 ||
        Math.abs(newCentroids[j].b - currentCentroids[j].b) > 0.1
      ) {
        converged = false;
        break;
      }
    }

    currentCentroids = newCentroids;

    if (converged) break;
  }

  return currentCentroids;
}

/**
 * Извлекает палитру из Blob изображения.
 * Возвращает ровно 5 цветов, отсортированных по доле пикселей в кластере.
 *
 * @param {Blob} imageBlob — исходное изображение
 * @returns {Promise<Array<{id: string, hex: string, source: 'auto'}>>}
 * @throws {Error} — если изображение нельзя обработать
 */
export async function extractPaletteFromImage(imageBlob) {
  if (!imageBlob) {
    throw new Error('Изображение не предоставлено');
  }

  // 1. Загружаем изображение
  const img = await loadImage(imageBlob);

  // 2. Создаём canvas и уменьшаем изображение
  const canvas = document.createElement('canvas');
  canvas.width = ANALYSIS_SIZE;
  canvas.height = ANALYSIS_SIZE;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE);

  // 3. Извлекаем уникальные пиксели
  const pixels = extractUniquePixels(canvas);

  if (pixels.length === 0) {
    throw new Error('Изображение не содержит видимых пикселей');
  }

  // 4. Определяем реальное количество кластеров
  const k = Math.min(TARGET_COLOR_COUNT, pixels.length);

  if (k === pixels.length && k < TARGET_COLOR_COUNT) {
    // Изображение содержит меньше 5 уникальных цветов — возвращаем все
    return pixels.map((pixel) => ({
      id: generateColorId(),
      hex: rgbToHex(pixel.r, pixel.g, pixel.b),
      source: 'auto',
    }));
  }

  // 5. Инициализируем центроиды через k-means++
  const centroids = initializeCentroids(pixels, k);

  // 6. Запускаем k-means
  const finalCentroids = runKMeans(pixels, centroids, 10);

  // 7. Считаем размер каждого кластера для сортировки
  const clusterSizes = finalCentroids.map(() => 0);

  for (const pixel of pixels) {
    let minDist = Infinity;
    let clusterIndex = 0;

    for (let i = 0; i < finalCentroids.length; i++) {
      const dist = colorDistance(pixel, finalCentroids[i]);
      if (dist < minDist) {
        minDist = dist;
        clusterIndex = i;
      }
    }

    clusterSizes[clusterIndex] += pixel.count;
  }

  // 8. Суммируем общее количество пикселей
  const totalPixels = clusterSizes.reduce((sum, size) => sum + size, 0);

  // 9. Создаём объекты цветов с долей пикселей
  const colorsWithSize = finalCentroids.map((centroid, i) => ({
    r: Math.round(centroid.r),
    g: Math.round(centroid.g),
    b: Math.round(centroid.b),
    size: clusterSizes[i] / Math.max(totalPixels, 1),
  }));

  // 10. Сортируем по доле пикселей (убывание) — наиболее характерные цвета первыми
  colorsWithSize.sort((a, b) => b.size - a.size);

  // 11. Формируем итоговый массив из k цветов
  return colorsWithSize.map(({ r, g, b }) => ({
    id: generateColorId(),
    hex: rgbToHex(r, g, b),
    source: 'auto',
  }));
}

/**
 * Валидирует HEX-цвет.
 * @param {string} hex
 * @returns {boolean}
 */
export function isValidHexColor(hex) {
  if (typeof hex !== 'string') return false;
  return /^#[0-9A-Fa-f]{6}$/.test(hex);
}

// ============================================================================
// Ограничения палитры
// ============================================================================

/**
 * Минимальное количество цветов в палитре при сохранении.
 */
export const MIN_PALETTE_COLORS = 4;

/**
 * Максимальное количество цветов в палитре.
 */
export const MAX_PALETTE_COLORS = 7;

// ============================================================================
// Создание цветов
// ============================================================================

/**
 * Создаёт объект цвета с ручным источником.
 * @param {string} hex — HEX-цвет в формате "#AABBCC"
 * @returns {{ id: string, hex: string, source: 'manual' }}
 */
export function createManualColor(hex) {
  return {
    id: generateColorId(),
    hex: isValidHexColor(hex) ? hex.toUpperCase() : hex,
    source: 'manual',
  };
}

/**
 * Создаёт объект цвета с автоматическим источником.
 * Используется внутри extractPaletteFromImage, экспортируется для совместимости.
 * @param {string} hex
 * @returns {{ id: string, hex: string, source: 'auto' }}
 */
export function createAutoColor(hex) {
  return {
    id: generateColorId(),
    hex: isValidHexColor(hex) ? hex.toUpperCase() : hex,
    source: 'auto',
  };
}

// ============================================================================
// Операции с палитрой
// ============================================================================

/**
 * Добавляет цвет в палитру.
 * Возвращает новую палитру без мутации исходной.
 *
 * @param {Array} palette — текущий массив цветов
 * @param {string} hexColor — HEX-код добавляемого цвета
 * @returns {{ palette: Array, error?: string }}
 */
export function addColorToPalette(palette, hexColor) {
  // Валидация входных данных
  if (!Array.isArray(palette)) {
    return { palette: [], error: 'palette должен быть массивом' };
  }
  if (!isValidHexColor(hexColor)) {
    return { palette: [...palette], error: 'Некорректный HEX-код цвета' };
  }

  // Проверка лимита
  if (palette.length >= MAX_PALETTE_COLORS) {
    return { palette: [...palette], error: `Палитра уже содержит ${MAX_PALETTE_COLORS} цветов` };
  }

  // Проверка на дубликат
  const normalizedHex = hexColor.toUpperCase();
  const exists = palette.some((c) => c.hex === normalizedHex);
  if (exists) {
    return { palette: [...palette], error: 'Этот цвет уже есть в палитре' };
  }

  // Создание и добавление
  const newColor = createManualColor(hexColor);
  return { palette: [...palette, newColor], error: null };
}

/**
 * Удаляет цвет из палитры.
 * Возвращает новую палитру без мутации исходной.
 *
 * @param {Array} palette — текущий массив цветов
 * @param {string} colorId — ID удаляемого цвета
 * @returns {{ palette: Array, error?: string }}
 */
export function removeColorFromPalette(palette, colorId) {
  if (!Array.isArray(palette)) {
    return { palette: [], error: 'palette должен быть массивом' };
  }
  if (typeof colorId !== 'string' || !colorId) {
    return { palette: [...palette], error: 'Некорректный colorId' };
  }

  return {
    palette: palette.filter((c) => c.id !== colorId),
    error: null,
  };
}

/**
 * Меняет порядок цветов в палитре.
 * Возвращает новую палитру без мутации исходной.
 *
 * @param {Array} palette — текущий массив цветов
 * @param {number} fromIndex — текущий индекс
 * @param {number} toIndex — целевой индекс
 * @returns {{ palette: Array, error?: string }}
 */
export function reorderPalette(palette, fromIndex, toIndex) {
  if (!Array.isArray(palette)) {
    return { palette: [], error: 'palette должен быть массивом' };
  }
  if (
    typeof fromIndex !== 'number' ||
    typeof toIndex !== 'number' ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= palette.length ||
    toIndex >= palette.length
  ) {
    return { palette: [...palette], error: 'Некорректные индексы' };
  }

  if (fromIndex === toIndex) {
    return { palette: [...palette], error: null };
  }

  const newPalette = [...palette];
  const [moved] = newPalette.splice(fromIndex, 1);
  newPalette.splice(toIndex, 0, moved);

  return { palette: newPalette, error: null };
}

// ============================================================================
// Валидация палитры
// ============================================================================

/**
 * Проверяет, что палитра готова к сохранению.
 * Палитра должна содержать от MIN до MAX цветов.
 *
 * @param {Array} palette — массив цветов
 * @returns {{ valid: boolean, error?: string }}
 */
export function isPaletteReadyForSave(palette) {
  if (!Array.isArray(palette)) {
    return { valid: false, error: 'Палитра должна быть массивом' };
  }

  if (palette.length < MIN_PALETTE_COLORS || palette.length > MAX_PALETTE_COLORS) {
    return {
      valid: false,
      error: `Палитра должна содержать от ${MIN_PALETTE_COLORS} до ${MAX_PALETTE_COLORS} цветов. Сейчас: ${palette.length}`,
    };
  }

  const validation = validatePalette(palette);
  if (!validation.valid) {
    return { valid: false, error: validation.error };
  }

  return { valid: true };
}

/**
 * Полная валидация палитры.
 * Возвращает объект с деталями ошибок для отображения.
 *
 * @param {Array} palette
 * @returns {{ valid: boolean, error?: string, details?: string[] }}
 */
export function validatePalette(palette) {
  const errors = [];

  if (!Array.isArray(palette)) {
    return { valid: false, error: 'Палитра должна быть массивом' };
  }

  // Проверка количества
  if (palette.length > MAX_PALETTE_COLORS) {
    errors.push(`Максимум ${MAX_PALETTE_COLORS} цветов в палитре`);
  }

  if (palette.length < MIN_PALETTE_COLORS) {
    errors.push(`Минимум ${MIN_PALETTE_COLORS} цвета в палитре`);
  }

  // Проверка каждого цвета
  const seenIds = new Set();
  const seenHexes = new Set();

  for (let i = 0; i < palette.length; i++) {
    const color = palette[i];

    // Проверка структуры
    if (!color || typeof color !== 'object') {
      errors.push(`Цвет #${i + 1}: должен быть объектом`);
      continue;
    }

    // Проверка ID
    if (typeof color.id !== 'string' || !color.id) {
      errors.push(`Цвет #${i + 1}: отсутствует id`);
    } else if (seenIds.has(color.id)) {
      errors.push(`Цвет #${i + 1}: дубликат id`);
    } else {
      seenIds.add(color.id);
    }

    // Проверка HEX
    if (!isValidHexColor(color.hex)) {
      errors.push(`Цвет #${i + 1}: некорректный HEX "${color.hex}"`);
    } else {
      const upperHex = color.hex.toUpperCase();
      if (seenHexes.has(upperHex)) {
        errors.push(`Цвет #${i + 1}: дубликат цвета ${upperHex}`);
      } else {
        seenHexes.add(upperHex);
      }
    }

    // Проверка source
    if (color.source !== 'auto' && color.source !== 'manual') {
      errors.push(`Цвет #${i + 1}: некорректный source "${color.source}"`);
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      error: errors.join('; '),
      details: errors,
    };
  }

  return { valid: true };
}

// ============================================================================
// Метаданные палитры
// ============================================================================

/**
 * Создаёт начальные метаданные палитры для нового референса.
 * @returns {{ isManual: boolean, lastEditedAt: null }}
 */
export function createPaletteMeta() {
  return {
    isManual: false,
    lastEditedAt: null,
  };
}

/**
 * Помечает палитру как ручную при первом изменении.
 * @param {{ isManual: boolean, lastEditedAt: string | null } | undefined} meta
 * @returns {{ isManual: boolean, lastEditedAt: string }}
 */
export function markPaletteAsManual(meta) {
  return {
    isManual: true,
    lastEditedAt: new Date().toISOString(),
  };
}

/**
 * Сбрасывает метаданные палитры на автоматические.
 * @param {{ isManual: boolean, lastEditedAt: string | null } | undefined} meta
 * @returns {{ isManual: boolean, lastEditedAt: null }}
 */
export function resetPaletteMetaToAuto(meta) {
  return {
    isManual: false,
    lastEditedAt: null,
  };
}

/**
 * Определяет, является ли палитра ручной.
 * Обработка старых референсов без paletteMeta (считаются автоматическими).
 *
 * @param {{ isManual: boolean, lastEditedAt: string | null } | undefined} meta
 * @returns {boolean}
 */
export function isPaletteManual(meta) {
  if (!meta || typeof meta.isManual !== 'boolean') {
    return false;
  }
  return meta.isManual === true;
}

/**
 * Нормализует paletteMeta с обратной совместимостью.
 * Если meta отсутствует или некорректна — возвращает дефолтную автоматическую.
 *
 * @param {{ isManual: boolean, lastEditedAt: string | null } | undefined} meta
 * @returns {{ isManual: boolean, lastEditedAt: string | null }}
 */
export function normalizePaletteMeta(meta) {
  if (!meta || typeof meta !== 'object' || typeof meta.isManual !== 'boolean') {
    return createPaletteMeta();
  }

  // lastEditedAt может быть null или ISO-строкой
  if (meta.lastEditedAt !== null && typeof meta.lastEditedAt !== 'string') {
    return {
      isManual: meta.isManual,
      lastEditedAt: null,
    };
  }

  return {
    isManual: meta.isManual,
    lastEditedAt: meta.lastEditedAt,
  };
}

/**
 * Проверяет, есть ли в палитре хотя бы один ручной цвет.
 * Используется как дополнительная проверка для защиты от перезаписи.
 *
 * @param {Array} palette
 * @returns {boolean}
 */
export function hasManualColors(palette) {
  if (!Array.isArray(palette)) return false;
  return palette.some((c) => c.source === 'manual');
}

/**
 * Проверяет, что палитра не пустая.
 * @param {Array} palette
 * @returns {boolean}
 */
export function isPaletteNotEmpty(palette) {
  return Array.isArray(palette) && palette.length > 0;
}
