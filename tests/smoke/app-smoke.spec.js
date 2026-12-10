import { test, expect } from '@playwright/test';

const BASE_URL = 'https://alenaosi719-coder.github.io/ReferenceArchive/';

/**
 * Smoke-тест полного пользовательского сценария Reference Archive.
 *
 * Проверяет:
 *  1. Открытие публичного адреса
 *  2. Страница входа
 *  3. Переход на регистрацию
 *  4. Регистрация нового пользователя
 *  5. Редирект на /login после регистрации
 *  6. Вход в систему
 *  7. Главная страница проектов
 *  8. Модальное окно создания проекта
 *  9. Создание проекта с первым разделом
 * 10. Переход в проект и отображение названия
 * 11. Выход из аккаунта → возврат на /login
 *
 * Все данные генерируются динамически через timestamp.
 * Изоляция обеспечивается временным BrowserContext Playwright.
 */
test('full user journey: register → login → create project → navigate → logout', async ({
  page,
}) => {
  // ────────────────────────────────────────────────────────────
  // Генерация уникальных тестовых данных
  // ────────────────────────────────────────────────────────────
  const timestamp = Date.now().toString(36);
  const email = `smoke-${timestamp}@example.com`;
  // Пароль > 6 символов — соответствует требованию validateRegistration
  const password = `smoke_${timestamp}`;
  const name = `Smoke User ${timestamp}`;
  const projectName = `Smoke Test Project ${timestamp}`;
  const sectionName = 'Main';

  // ────────────────────────────────────────────────────────────
  // Шаг 1: Открыть главный адрес приложения
  // ────────────────────────────────────────────────────────────
  await page.goto(BASE_URL);
  await expect(page).toHaveTitle(/Reference Archive/);

  // ────────────────────────────────────────────────────────────
  // Шаг 2: Страница входа — убеждаемся, что мы на /login
  //         (если сессия есть, PublicOnlyRoute редиректнёт на /projects)
  // ────────────────────────────────────────────────────────────
  await expect(page).toHaveURL(/\/login|\/projects/);

  // Если мы на /projects — это означает что есть старая сессия.
  // В fresh BrowserContext это маловероятно, но на всякий случай
  // перейдём явно на /login.
  await page.goto(`${BASE_URL}#/login`);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();

  // ────────────────────────────────────────────────────────────
  // Шаг 3: Переход на регистрацию
  // ────────────────────────────────────────────────────────────
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click();
  await expect(page).toHaveURL(/\/register/);
  await expect(page.getByRole('heading', { name: 'Регистрация' })).toBeVisible();

  // ────────────────────────────────────────────────────────────
  // Шаг 4: Регистрация нового пользователя
  // ────────────────────────────────────────────────────────────
  await page.getByLabel('Имя').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByLabel('Подтвердите пароль').fill(password);

  await page.getByRole('button', { name: 'Создать аккаунт' }).click();

  // ────────────────────────────────────────────────────────────
  // Шаг 5: После регистрации — редирект на /login
  //         Ожидаем заголовок «Вход» (не фиксированный timeout)
  // ────────────────────────────────────────────────────────────
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();

  // ────────────────────────────────────────────────────────────
  // Шаг 6: Вход в систему
  // PBKDF2 (600k итераций) занимает 2-5 сек, поэтому таймаут 120s
  // ────────────────────────────────────────────────────────────
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();

  // ────────────────────────────────────────────────────────────
  // Шаг 7: Главная страница проектов
  // PublicOnlyRoute перенаправляет авторизованных на /projects
  // ────────────────────────────────────────────────────────────
  await expect(page).toHaveURL(/\/projects(\/|$)/);

  // Ждём загрузки контента — либо пустое состояние, либо заголовок
  // (используем getByText — заголовки в LibraryPage это <Text>, не <h1>/<h2>)
  await expect(page.getByText('У вас пока нет проектов').or(page.getByText('Мои проекты'))).toBeVisible();

  // ────────────────────────────────────────────────────────────
  // Шаг 8: Открытие модального окна создания проекта
  // Кнопка «Создать проект» — ActionIcon с title="Создать проект"
  // ────────────────────────────────────────────────────────────
  // Сначала убедимся что на экране обзора (projects, но не внутри конкретного проекта)
  await expect(page).toHaveURL(/\/projects(\/|$)/);

  await page.getByTitle('Создать проект').click();

  // ────────────────────────────────────────────────────────────
  // Шаг 9: Создание проекта с первым разделом
  // Модальное окно «Новый проект»
  // ────────────────────────────────────────────────────────────
  await expect(page.getByRole('heading', { name: 'Новый проект' })).toBeVisible();

  await page.getByLabel('Название проекта').fill(projectName);
  await page.getByLabel('Название первого раздела').fill(sectionName);
  // Кнопка "Создать" внутри модалки — ищем внутри dialog
  await page.getByRole('dialog').getByRole('button', { name: 'Создать' }).click();

  // ────────────────────────────────────────────────────────────
  // Шаг 10: Переход в созданный проект
  // handleCreateProject → navigate(`/projects/${result.data.project.id}`)
  // URL должен содержать /projects/ и UUID
  // ────────────────────────────────────────────────────────────
  // Ожидаем навигацию на страницу проекта (URL: /projects/:projectId)
  await expect(page).toHaveURL(/\/projects\/[\w-]+/);

  // Название проекта отображается в library-header (основная область)
  await expect(page.locator('.library-header').getByText(projectName)).toBeVisible();

  // Название проекта дублируется в Sidebar — избыточно проверять

  // ────────────────────────────────────────────────────────────
  // Шаг 11: Выход из аккаунта
  // Кнопка «Выйти» — ActionIcon в Topbar с title="Выйти"
  // ────────────────────────────────────────────────────────────
  await page.getByTitle('Выйти').click();

  // Редирект обратно на /login (logout → navigate('/login'))
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
});
