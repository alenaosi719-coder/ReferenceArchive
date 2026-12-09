/**
 * PublicOnlyRoute — защитная обёртка для публичных маршрутов.
 *
 * Если пользователь авторизован — перенаправляет на /projects.
 * Пока идёт восстановление сессии (loading = true) — ничего не делает,
 * чтобы избежать преждевременного перенаправления.
 *
 * Паттерн: использует Outlet из react-router-dom v7.
 *
 * ARCHITECTURE.md §10.1
 */

import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthProvider';

/**
 * @param {Object} _props — игнорируется
 */
export default function PublicOnlyRoute(_props) {
  const { isAuthenticated, loading } = useAuth();

  // Пока сессия восстанавливается — не перенаправляем
  if (loading) {
    return null;
  }

  // Пользователь авторизован — на главную
  if (isAuthenticated) {
    return <Navigate to="/projects" replace />;
  }

  // Неавторизован — показываем вложенные маршруты
  return <Outlet />;
}
