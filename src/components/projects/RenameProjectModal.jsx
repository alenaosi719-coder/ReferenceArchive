import { useState, useCallback } from 'react';
import { Modal, TextInput, Button, Flex } from '@mantine/core';
import { notifications } from '@mantine/notifications';

/**
 * RenameProjectModal — модалка переименования проекта.
 */

export default function RenameProjectModal({
  opened,
  onClose,
  project,
  onUpdate,
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetFields = useCallback(() => {
    setName('');
    setError('');
  }, []);

  const handleClose = useCallback(() => {
    resetFields();
    onClose();
  }, [onClose, resetFields]);

  const handleOpen = useCallback(() => {
    setName(project?.name || '');
    setError('');
  }, [project]);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const trimmed = name.trim();
      if (!trimmed) {
        setError('Введите название проекта');
        return;
      }

      setSubmitting(true);
      setError('');

      try {
        const result = await onUpdate(project.id, trimmed);
        if (result?.success) {
          notifications.show({
            message: 'Проект переименован',
            color: 'var(--ra-success)',
          });
          handleClose();
        } else {
          setError(result?.error || 'Не удалось переименовать проект');
        }
      } catch (err) {
        setError(err.message || 'Не удалось переименовать проект');
        notifications.show({
          message: err.message || 'Не удалось переименовать проект',
          color: 'var(--ra-error)',
        });
      } finally {
        setSubmitting(false);
      }
    },
    [name, project, onUpdate, handleClose],
  );

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title="Переименовать проект"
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
            label="Название проекта"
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
