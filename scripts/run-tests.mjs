/**
 * Orchestrator для запуска всех работающих Node.js-тестов.
 * Запуск: npm test
 *
 * Последовательно запускает каждый тест через child_process.spawn.
 * Передаёт вывод дочерних процессов в терминал (stdio: inherit).
 * Продолжает запуск даже при ошибке предыдущего теста.
 * В конце выводит сводку и exit-код 0/1.
 */

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const nodeBin = process.execPath;

const tests = [
  'tests/unit/imageValidation.test.js',
  'tests/paletteUtils.test.mjs',
  'tests/paletteEditor.test.mjs',
  'tests/paletteMeta.test.mjs',
  'tests/editModalIntegration.test.mjs',
  'tests/integration/referenceService.test.js',
  'tests/integration/realIndexedDB2.test.js',
];

const passed = [];
const failed = [];

for (const test of tests) {
  const testPath = resolve(__dirname, '..', test);

  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`▶ Running: ${test}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  await new Promise((resolve) => {
    let settled = false;

    function settle(result) {
      if (settled) return;
      settled = true;
      resolve(result);
    }

    const proc = spawn(nodeBin, [testPath], {
      stdio: 'inherit',
    });

    proc.on('close', (code) => {
      if (code === 0) {
        passed.push(test);
      } else {
        failed.push(test);
      }
      settle(code);
    });

    proc.on('error', (err) => {
      console.error(`\n❌ Failed to spawn "${test}": ${err.message}`);
      failed.push(test);
      settle(err);
    });
  });
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`  Passed: ${passed.length}/${tests.length}`);

if (failed.length > 0) {
  console.log(`  Failed: ${failed.length}/${tests.length}`);
  console.log('\n  Failed tests:');
  for (const t of failed) {
    console.log(`    - ${t}`);
  }
}

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

process.exitCode = failed.length > 0 ? 1 : 0;
