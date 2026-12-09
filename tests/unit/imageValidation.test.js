/**
 * Unit-тесты для imageUtils и validation.
 * Запуск: node tests/unit/imageValidation.test.js
 * 
 * Не требует IndexedDB или DOM.
 */

import { isSupportedImage, isValidFileSize, validateImageFile, createImageURL, revokeImageURL } from '../../src/utils/imageUtils.js';
import { validateReferenceForm } from '../../src/utils/validation.js';

// ── Вспомогательные ──────────────────────────────────────────────

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`  ✅ ${message}`);
  } else {
    failed++;
    console.error(`  ❌ ${message}`);
  }
}

function assertThrows(fn, expectedMessage) {
  try {
    fn();
    console.error(`  ❌ Ожидалась ошибка: "${expectedMessage}"`);
    failed++;
  } catch (e) {
    if (expectedMessage && !e.message.includes(expectedMessage)) {
      console.error(`  ❌ Ошибка "${e.message}" не содержит "${expectedMessage}"`);
      failed++;
    } else {
      passed++;
      console.log(`  ✅ Ошибка: "${e.message}"`);
    }
  }
}

// ── isSupportedImage ────────────────────────────────────────────

console.log('\n📦 isSupportedImage');

assert(isSupportedImage('image/jpeg') === true, 'image/jpeg → true');
assert(isSupportedImage('image/png') === true, 'image/png → true');
assert(isSupportedImage('image/webp') === true, 'image/webp → true');
assert(isSupportedImage('image/gif') === false, 'image/gif → false');
assert(isSupportedImage('image/svg+xml') === false, 'image/svg+xml → false');
assert(isSupportedImage('application/pdf') === false, 'application/pdf → false');
assert(isSupportedImage('') === false, 'пустая строка → false');

// ── isValidFileSize ─────────────────────────────────────────────

console.log('\n📦 isValidFileSize');

const result1 = isValidFileSize(1024, 20 * 1024 * 1024);
assert(result1.valid === true, '1 KB < 20 MB → valid');

const result2 = isValidFileSize(20 * 1024 * 1024, 20 * 1024 * 1024);
assert(result2.valid === true, '20 MB = 20 MB → valid');

const result3 = isValidFileSize(21 * 1024 * 1024, 20 * 1024 * 1024);
assert(result3.valid === false, '21 MB > 20 MB → invalid');

const result4 = isValidFileSize(NaN, 20 * 1024 * 1024);
assert(result4.valid === false, 'NaN size → invalid');

// ── validateImageFile ──────────────────────────────────────────

console.log('\n📦 validateImageFile');

// Создаём Blob с MIME-типом (Blob API поддерживает type)
const jpegBlob = new Blob(['fake jpeg'], { type: 'image/jpeg' });
const pngBlob = new Blob(['fake png'], { type: 'image/png' });
const webpBlob = new Blob(['fake webp'], { type: 'image/webp' });
const gifBlob = new Blob(['fake gif'], { type: 'image/gif' });
const noTypeBlob = new Blob(['fake'], { type: '' });

// Большой файл (>20 MB)
const bigBlob = new Blob(['x'.repeat(21 * 1024 * 1024)], { type: 'image/jpeg' });

let r;

r = validateImageFile(jpegBlob);
assert(r.valid === true, 'valid JPEG → true');

r = validateImageFile(pngBlob);
assert(r.valid === true, 'valid PNG → true');

r = validateImageFile(webpBlob);
assert(r.valid === true, 'valid WebP → true');

r = validateImageFile(gifBlob);
assert(r.valid === false, 'GIF → false');
assert(r.errors.length > 0 && r.errors[0].includes('Поддерживаются форматы'), 'GIF → correct error message');

r = validateImageFile(noTypeBlob);
assert(r.valid === false, 'empty type → false');
assert(r.errors.length > 0 && r.errors[0].includes('Поддерживаются форматы'), 'empty type → correct error message');

r = validateImageFile(null);
assert(r.valid === false, 'null → false');
assert(r.errors.includes('Добавьте изображение'), 'null → correct error message');

r = validateImageFile(undefined);
assert(r.valid === false, 'undefined → false');
assert(r.errors.includes('Добавьте изображение'), 'undefined → correct error message');

r = validateImageFile(bigBlob, 20 * 1024 * 1024);
assert(r.valid === false, '>20 MB → false');
assert(r.errors.some(e => e.includes('превышает')), '>20 MB → size error');

r = validateImageFile(bigBlob, 30 * 1024 * 1024);
assert(r.valid === true, '>20 MB but limit 30 MB → true');

// ── validateReferenceForm ────────────────────────────────────────

console.log('\n📦 validateReferenceForm');

let v;

v = validateReferenceForm({ image: jpegBlob, title: 'Test' });
assert(v.valid === true, 'image + title → valid');

v = validateReferenceForm({ image: jpegBlob, title: '' });
assert(v.valid === false, 'empty title → invalid');
assert(v.errors.includes('Введите название'), 'empty title → correct error');

v = validateReferenceForm({ image: jpegBlob, title: '   ' });
assert(v.valid === false, 'whitespace title → invalid');

v = validateReferenceForm({ image: null, title: 'Test' });
assert(v.valid === false, 'no image → invalid');
assert(v.errors.includes('Добавьте изображение'), 'no image → correct error');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'https://example.com' });
assert(v.valid === true, 'valid HTTPS URL → valid');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'http://example.com/path' });
assert(v.valid === true, 'valid HTTP URL → valid');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'ftp://example.com' });
assert(v.valid === false, 'FTP URL → invalid');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: 'not-a-url' });
assert(v.valid === false, 'invalid URL → invalid');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', sourceUrl: '' });
assert(v.valid === true, 'empty sourceUrl → valid (treated as not provided)');

v = validateReferenceForm({ image: jpegBlob, title: 'Test', note: 'some note' });
assert(v.valid === true, 'note present → still valid');

v = validateReferenceForm({});
assert(v.valid === false, 'empty fields → invalid');
assert(v.errors.length >= 2, 'empty fields → multiple errors');

// ── createImageURL / revokeImageURL ──────────────────────────────

console.log('\n📦 createImageURL / revokeImageURL');

const url = createImageURL(jpegBlob);
assert(typeof url === 'string' && url.startsWith('blob:'), 'createImageURL returns blob: URL');

revokeImageURL(url);
assert(true, 'revokeImageURL completes without error');

// ── Итог ────────────────────────────────────────────────────────

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`  Результаты: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

if (failed > 0) {
  process.exit(1);
}
