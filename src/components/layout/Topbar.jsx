import { useContext } from 'react';
import { Flex, Text, ActionIcon } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import LibraryContext from '../../app/libraryContext';
import { LogOut } from 'lucide-react';

/**
 * Topbar — верхняя панель рабочей области.
 *
 * Содержит:
 * - Заголовок «Библиотека» (Russo One)
 * - Кнопку «Выйти» справа
 *
 * ARCHITECTURE.md §13 — components/layout/Topbar
 * DESIGN.md §6.2, §6.3
 */

export default function Topbar() {
  const { logout, userId } = useAuth();
  const navigate = useNavigate();
  const { projectId, sectionId } = useContext(LibraryContext);

  return (
    <Flex
      align="center"
      style={{
        height: 56,
        padding: '0 24px',
        backgroundColor: 'var(--ra-bg-surface)',
        borderBottom: `1px solid var(--ra-border-default)`,
        flexShrink: 0,
      }}
    >
      <Text
        size="lg"
        weight={400}
        c="textPrimary"
        style={{
          fontFamily: 'RussoOne, sans-serif',
          fontSize: '22px',
          letterSpacing: '0.02em',
          lineHeight: '1.3',
        }}
      >
        Библиотека
      </Text>

      <ActionIcon
        variant="subtle"
        size="md"
        title="Выйти"
        onClick={() => {
          logout();
          navigate('/login', { replace: true });
        }}
        style={{
          marginLeft: 'auto',
          color: '#B8D8EC',
        }}
        data-hover-color="#E2EDF5"
        onPointerOver={(e) => {
          e.currentTarget.style.color = '#E2EDF5';
        }}
        onPointerOut={(e) => {
          e.currentTarget.style.color = '#B8D8EC';
        }}
      >
        <LogOut size={18} />
      </ActionIcon>
    </Flex>
  );
}
