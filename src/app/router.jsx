import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import PublicOnlyRoute from './PublicOnlyRoute';
import AppLayout from '../components/layout/AppLayout';
import LibraryPage from '../pages/LibraryPage';
import ReferencePage from '../pages/ReferencePage';
import DevTypographyPage from '../pages/DevTypographyPage';
import DevInterfacePreview from '../pages/DevInterfacePreview';
import DevReferenceCardsPreview from '../pages/DevReferenceCardsPreview';
import DevSearchFilterPreview from '../pages/DevSearchFilterPreview';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';

function Router() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Временный маршрут для проверки Layout — только в dev-режиме */}
        {import.meta.env.DEV && (
          <>
            <Route path="/dev" element={<AppLayout><LibraryPage /></AppLayout>} />
            <Route path="/dev/typography" element={<AppLayout><DevTypographyPage /></AppLayout>} />
            <Route path="/dev/interface-preview" element={<DevInterfacePreview />} />
            <Route path="/dev/reference-cards" element={<DevReferenceCardsPreview />} />
            <Route path="/dev/search-filter" element={<DevSearchFilterPreview />} />
          </>
        )}

        {/* Корень — перенаправление на рабочую область */}
        <Route path="/" element={<Navigate to="/projects" replace />} />

        {/* Публичные маршруты — доступны только неавторизованным */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />

          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Защищённые маршруты — только для авторизованных */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            {/* Основная рабочая область — библиотека */}
            <Route
              path="/projects"
              element={<LibraryPage />}
            />

            {/* Библиотека референсов проекта или раздела */}
            <Route
              path="/projects/:projectId"
              element={<LibraryPage />}
            />

            {/* Просмотр референса */}
            <Route
              path="/projects/:projectId/references/:referenceId"
              element={<ReferencePage />}
            />
          </Route>
        </Route>

        {/* Заглушка: 404 — страница не найдена */}
        <Route path="/404" element={<PageStub title="404 — Страница не найдена" />} />

        {/* Перенаправление с неизвестных маршрутов */}
        <Route path="*" element={<Navigate to="/projects" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

/**
 * Простая заглушка для всех ещё не реализованных страниц.
 * Использует уже настроенную тему Mantine.
 */
import { Paper, Text, Title, Button } from '@mantine/core';

function PageStub({ title }) {
  return (
    <Paper
      withBorder
      radius="md"
      p="xl"
      style={{
        maxWidth: 400,
        margin: '80px auto',
        backgroundColor: 'var(--mantine-color-surface)',
        borderColor: 'var(--mantine-color-border-default)',
      }}
    >
      <Title order={2} mb="sm">
        {title}
      </Title>
      <Text c="dimmed" mb="xl">
        Эта страница будет реализована на следующих этапах.
      </Text>
      <Button component="a" href="/projects" variant="default" radius="sm">
        Перейти к проектам
      </Button>
    </Paper>
  );
}

export default Router;
