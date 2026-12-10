import { Modal, Button, Text, Group } from '@mantine/core';

/**
 * DeleteConfirmModal — универсальный диалог подтверждения удаления.
 *
 * Поддерживает кастомные title и message через props.
 * Дефолтные значения ориентированы на удаление референса.
 *
 * Отвечает за:
 * - Подтверждение перед удалением референса / раздела
 * - Предупреждение о необратимости действия
 * - Предупреждающий визуальный стиль кнопки удаления
 *
 * DESIGN.md §12 — модальные окна для действий
 */

/**
 * @typedef {Object} DeleteConfirmModalProps
 * @property {boolean} opened — Видимость модалки
 * @property {() => void} onClose — Закрыть модалку без действий
 * @property {() => void} onConfirm — Выполнить удаление
 * @property {boolean} [loading] — Состояние загрузки (опционально)
 * @property {string} [title] — Заголовок модалки (по умолчанию: "Удалить референс?")
 * @property {string} [message] — Текст предупреждения (по умолчанию: текст про референс)
 */

export default function DeleteConfirmModal({
  opened,
  onClose,
  onConfirm,
  loading = false,
  title = 'Удалить референс?',
  message = 'Это действие нельзя отменить. Референс будет удалён без возможности восстановления.',
}) {
  return (
    <Modal
      opened={opened}
      onClose={() => { if (!loading) { onClose(); } }}
      title={title}
      centered
      closeOnClickOutside={!loading}
      closeOnEscape={!loading}
      styles={{
        content: {
          backgroundColor: 'var(--ra-bg-surface)',
          borderColor: 'var(--ra-border-default)',
        },
        header: {
          backgroundColor: 'var(--ra-bg-surface)',
          borderBottom: `1px solid var(--ra-border-subtle)`,
        },
        body: {
          backgroundColor: 'var(--ra-bg-surface)',
        },
        title: {
          color: 'var(--ra-text-primary)',
          fontSize: '18px',
          fontWeight: 500,
        },
      }}
    >
      <Text c="textMuted" size="sm" style={{ lineHeight: '1.5', marginBottom: 24 }}>
        {message}
      </Text>

      <Group justify="flex-end" gap="sm">
        <Button
          onClick={onClose}
          disabled={loading}
          style={{
            backgroundColor: 'transparent',
            color: '#F2EEF2',
            borderColor: 'transparent',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#641E35';
            e.currentTarget.style.borderColor = '#641E35';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.borderColor = 'transparent';
          }}
        >
          Отмена
        </Button>
        <Button
          onClick={onConfirm}
          disabled={loading}
          color="error"
          variant="filled"
        >
          Удалить
        </Button>
      </Group>
    </Modal>
  );
}
