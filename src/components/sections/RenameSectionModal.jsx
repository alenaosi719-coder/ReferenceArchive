import { useState, useCallback } from 'react';
import { Modal, TextInput, Button, Flex } from '@mantine/core';
import { notifications } from '@mantine/notifications';

/**
 * RenameSectionModal — модалка переименования раздела.
 *
 * Состояния:
 * - default → поле ввода с текущим названием
 * - submitting → кнопка disabled + Loader
 * - error → ошибка, поля и значения сохраняются
 */

export default function RenameSectionModal({ opened, onClose, section, onUpdate }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Инициализация поля при открытии модалки
  const handleOpen = useCallback(() => {
    setName(section?.name || '');
    setError('');
  }, [section]);

  const handleClose = useCallback(() => {
    setName('');
    setError('');
    onClose();
  }, [onClose]);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const trimmed = name.trim();
      if (!trimmed) {
        setError('Введите название раздела');
        return;
      }

      setSubmitting(true);
      setError('');

      try {
        await onUpdate(trimmed);
        notifications.show({
          message: 'Раздел переименован',
          color: 'var(--ra-success)',
        });
        handleClose();
      } catch (err) {
        setError(err.message || 'Не удалось переименовать раздел');
        notifications.show({
          message: err.message || 'Не удалось переименовать раздел',
          color: 'var(--ra-error)',
        });
      } finally {
        setSubmitting(false);
      }
    },
    [name, onUpdate, handleClose],
  );

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title="Переименовать раздел"
      centered
      size="sm"
      closeOnEscape
      closeOnClickOutside={!submitting}
      styles={{
        title: {
          fontFamily: 'RussoOne, sans-serif',
          fontSize: '20px',
          fontWeight: 700,
          color: '#F2EEF2',
        },
        header: {
          backgroundColor: '#17151A',
          borderBottom: '1px solid #39313D',
        },
        content: {
          backgroundColor: '#17151A',
        },
        body: {
          backgroundColor: '#17151A',
        },
      }}
    >
      <form onSubmit={handleSubmit}>
        <Flex direction="column" gap="md">
          <TextInput
            label="Название раздела"
            placeholder="Введите название"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            error={error}
            required
            autoFocus
            data-autofocus
            disabled={submitting}
            styles={{
              input: { height: '36px' },
            }}
          />

          <Flex justify="flex-end" gap="sm" mt="md">
            <Button variant="default" onClick={handleClose} disabled={submitting}>
              Отмена
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Сохранение…' : 'Сохранить'}
            </Button>
          </Flex>
        </Flex>
      </form>
    </Modal>
  );
}
