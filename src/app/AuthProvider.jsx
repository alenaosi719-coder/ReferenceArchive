/**
 * AuthProvider — React Context для управления состоянием авторизации.
 *
 * Предоставляет:
 * - user (безопасные данные, без passwordHash и salt)
 * - userId
 * - loading (состояние восстановления сессии)
 * - isAuthenticated
 * - register(), login(), logout()
 *
 * ARCHITECTURE.md §7.4
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { register, login, restoreSession, logout } from '../services/authService';

// ---------------------------------------------------------------------------
// Контекст
// ---------------------------------------------------------------------------

const AuthContext = createContext(null);

/**
 * Хук для доступа к AuthContext.
 * @returns {React.ContextType<typeof AuthContext>}
 * @throws {Error} если используется вне AuthProvider
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// ---------------------------------------------------------------------------
// Провайдер
// ---------------------------------------------------------------------------

/**
 * @param {Object} props
 * @param {React.ReactNode} props.children
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  /**
   * Восстановление сессии при первом монтировании.
   */
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const restoredUser = await restoreSession();
        if (!cancelled) {
          setUser(restoredUser);
        }
      } catch {
        // Ошибка IndexedDB — сессия не восстановлена, пользователь не авторизован
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Регистрация нового пользователя.
   * @param {Object} params
   * @param {string} params.name
   * @param {string} params.email
   * @param {string} params.password
   * @returns {Promise<void>}
   * @throws {Error}
   */
  const handleRegister = useCallback(async ({ name, email, password }) => {
    await register({ name, email, password });
    // Регистрация не создаёт сессию автоматически.
    // Пользователь должен войти вручную.
    setUser(null);
  }, []);

  /**
   * Вход в аккаунт.
   * @param {Object} params
   * @param {string} params.email
   * @param {string} params.password
   * @returns {Promise<void>}
   * @throws {Error}
   */
  const handleLogin = useCallback(async ({ email, password }) => {
    const safeUser = await login({ email, password });
    setUser(safeUser);
  }, []);

  /**
   * Выход из аккаунта.
   */
  const handleLogout = useCallback(() => {
    logout();
    setUser(null);
  }, []);

  // ---------------------------------------------------------------------------
  // Значение контекста
  // ---------------------------------------------------------------------------

  const value = {
    user,
    userId: user?.id ?? null,
    loading,
    isAuthenticated: !!user,

    register: handleRegister,
    login: handleLogin,
    logout: handleLogout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
