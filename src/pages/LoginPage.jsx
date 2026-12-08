import { useState, useCallback } from 'react';
import {
  Paper,
  Title,
  Text,
  TextInput,
  PasswordInput,
  Button,
  Anchor,
  Flex,
  Divider,
} from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { notifications } from '@mantine/notifications';
import { useAuth } from '../app/AuthProvider';
import { validateLogin } from '../utils/validation';

/**
 * LoginPage — страница входа в аккаунт.
 *
 * Использует существующий useAuth().login и validation.js.
 * После успешного входа: notifications + redirect на /projects (через PublicOnlyRoute).
 * После ошибки: notifications для серверных ошибок, inline-ошибки для валидации.
 *
 * ARCHITECTURE.md §7 — pages/LoginPage
 * DESIGN.md §2, §6 — тёмная тема, бордовый акцент
 */

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ email: null, password: null });

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();

      // Валидация
      const validation = validateLogin({ email, password });
      if (!validation.valid) {
        const fieldErrors = {};
        validation.errors.forEach((err) => {
          if (err.includes('email')) {
            fieldErrors.email = err;
          } else if (err.includes('пароль')) {
            fieldErrors.password = err;
          }
        });
        setErrors(fieldErrors);
        return;
      }

      setErrors({ email: null, password: null });
      setLoading(true);

      try {
        await login({ email: email.trim(), password });
        // После входа PublicOnlyRoute автоматически перенаправит на /projects
      } catch (err) {
        // Ошибка входа (неверные данные, IndexedDB и т.д.)
        const message =
          err.message === 'Неверный email или пароль'
            ? 'Неверный email или пароль'
            : 'Ошибка при входе. Попробуйте ещё раз.';
        notifications.show({
          message,
          color: 'red',
          duration: 5000,
        });
      } finally {
        setLoading(false);
      }
    },
    [email, password, login],
  );

  return (
    <Flex
      direction="column"
      align="center"
      justify="center"
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--ra-bg-main)',
        padding: '24px',
      }}
    >
      <Paper
        withBorder
        radius="md"
        p="xl"
        style={{
          width: '100%',
          maxWidth: 400,
          backgroundColor: 'var(--ra-bg-surface)',
          borderColor: 'var(--ra-border-default)',
        }}
      >
        {/* Заголовок */}
        <Title order={1} mb="xs" style={{ fontSize: '28px' }}>
          Вход
        </Title>
        <Text size="sm" c="textMuted" mb="xl" style={{ lineHeight: '1.4' }}>
          Введите данные для входа в аккаунт
        </Text>

        <Divider mb="xl" style={{ borderColor: 'var(--ra-border-subtle)' }} />

        {/* Форма */}
        <form onSubmit={handleSubmit}>
          <TextInput
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
            }}
            error={errors.email}
            radius="sm"
            size="md"
            autoComplete="email"
          />

          <PasswordInput
            label="Пароль"
            placeholder="Введите пароль"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
            }}
            error={errors.password}
            radius="sm"
            size="md"
            autoComplete="current-password"
            mt="md"
          />

          <Button
            type="submit"
            fullWidth
            mt="xl"
            size="md"
            radius="sm"
            loading={loading}
            disabled={loading}
            variant="filled"
            color="burgundy"
          >
            Войти
          </Button>
        </form>

        {/* Ссылка на регистрацию */}
        <Flex justify="center" mt="lg">
          <Anchor component={Link} to="/register" size="sm" c="textMuted">
            Нет аккаунта? Зарегистрироваться
          </Anchor>
        </Flex>
      </Paper>
    </Flex>
  );
}
