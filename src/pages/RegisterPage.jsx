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
import { validateRegistration } from '../utils/validation';

/**
 * RegisterPage — страница регистрации нового аккаунта.
 *
 * Использует существующий useAuth().register и validation.js.
 * После успешной регистрации: notifications + redirect на /login.
 * При ошибках (валидация, дубликат email, IndexedDB): уведомления + оставаться на странице.
 *
 * ARCHITECTURE.md §7 — pages/RegisterPage
 * DESIGN.md §2, §6 — тёмная тема, бордовый акцент
 */

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({
    name: null,
    email: null,
    password: null,
    confirmPassword: null,
  });

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();

      // Сброс ошибок
      const newErrors = { name: null, email: null, password: null, confirmPassword: null };

      // Валидация обязательных полей
      const validation = validateRegistration({ name, email, password });
      if (!validation.valid) {
        validation.errors.forEach((err) => {
          if (err.includes('имя')) {
            newErrors.name = err;
          } else if (err.includes('email')) {
            newErrors.email = err;
          } else if (err.includes('пароль') && !err.includes('подтверждение')) {
            newErrors.password = err;
          }
        });
        setErrors(newErrors);
        return;
      }

      // Проверка совпадения паролей
      if (password !== confirmPassword) {
        newErrors.confirmPassword = 'Пароли не совпадают';
        setErrors(newErrors);
        return;
      }

      setErrors({ name: null, email: null, password: null, confirmPassword: null });
      setLoading(true);

      try {
        await register({ name: name.trim(), email: email.trim(), password });

        // Регистрация успешна → показываем уведомление и перенаправляем на /login
        notifications.show({
          message: 'Регистрация успешна. Войдите в аккаунт.',
          color: 'teal',
        });

        navigate('/login', { replace: true });
      } catch (err) {
        // Дубликат email — конкретное сообщение, остальные ошибки — общее
        if (err.message === 'Пользователь с таким email уже существует') {
          notifications.show({
            message: 'Пользователь с таким email уже существует',
            color: 'red',
            duration: 5000,
          });
        } else {
          notifications.show({
            message: 'Ошибка при регистрации. Попробуйте ещё раз.',
            color: 'red',
            duration: 5000,
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [name, email, password, confirmPassword, register, navigate],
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
          Регистрация
        </Title>
        <Text size="sm" c="textMuted" mb="xl" style={{ lineHeight: '1.4' }}>
          Создайте аккаунт для начала работы
        </Text>

        <Divider mb="xl" style={{ borderColor: 'var(--ra-border-subtle)' }} />

        {/* Форма */}
        <form onSubmit={handleSubmit}>
          <TextInput
            label="Имя"
            placeholder="Ваше имя"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
            }}
            error={errors.name}
            radius="sm"
            size="md"
            autoComplete="name"
          />

          <TextInput
            label="Email"
            placeholder="you@example.com"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
            }}
            error={errors.email}
            radius="sm"
            size="md"
            autoComplete="email"
            mt="md"
          />

          <PasswordInput
            label="Пароль"
            placeholder="Минимум 6 символов"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
            }}
            error={errors.password}
            radius="sm"
            size="md"
            autoComplete="new-password"
            mt="md"
          />

          <PasswordInput
            label="Подтвердите пароль"
            placeholder="Повторите пароль"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errors.confirmPassword)
                setErrors((prev) => ({ ...prev, confirmPassword: null }));
            }}
            error={errors.confirmPassword}
            radius="sm"
            size="md"
            autoComplete="new-password"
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
            Создать аккаунт
          </Button>
        </form>

        {/* Ссылка на вход */}
        <Flex justify="center" mt="lg">
          <Anchor component={Link} to="/login" size="sm" c="textMuted">
            Уже есть аккаунт? Войти
          </Anchor>
        </Flex>
      </Paper>
    </Flex>
  );
}
