import { defineConfig } from '@playwright/test';

/**
 * Playwright config для smoke-теста опубликованного Reference Archive.
 *
 * Тестирует реальный пользовательский сценарий:
 * регистрация → вход → создание проекта → выход
 *
 * Работает против опубликованного сайта (GitHub Pages), не требует локального сервера.
 */
export default defineConfig({
  testDir: './tests/smoke',
  timeout: 120_000, // PBKDF2: 600k итераций на вход могут занять 3-5 сек
  retries: 0,       // smoke должен быть детерминированным
  reporter: 'html', // HTML-отчёт доступен после запуска

  use: {
    baseURL: 'https://alenaosi719-coder.github.io/ReferenceArchive/',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
  },
});
