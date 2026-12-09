/**
 * ProtectedRoute — защитная обёртка для авторизованных маршрутов.
 *
 * Если пользователь не авторизован — перенаправляет на /login.
 * Пока идёт восстановление сессии (loading = true) — ничего не делает,
 * чтобы избежать преждевременного перенаправления.
 *
 * Паттерн: использует Outlet из react-router-dom v7.
 *
 * ARCHITECTURE.md §10.1
 */

import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';

/**
 * @param {Object} _props — игнорируется
 */
export default function ProtectedRoute(_props) {
  const { isAuthenticated, loading } = useAuth();

  // Пока сессия восстанавливается — не перенаправляем
  if (loading) {
    return null;
  }

  // Пользователь не авторизован — на вход
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Авторизован — показываем вложенные маршруты
  return <Outlet />;
}
