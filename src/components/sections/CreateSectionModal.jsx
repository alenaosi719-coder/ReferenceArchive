import { useState, useCallback } from 'react';
import { Modal, TextInput, Button, Flex } from '@mantine/core';
import { notifications } from '@mantine/notifications';

/**
 * CreateSectionModal — модалка создания нового раздела.
 *
 * Состояния:
 * - default → поле ввода названия
 * - submitting → кнопка disabled + текст "Создание…"
 * - error → ошибка, поля и значения сохраняются
 */

export default function CreateSectionModal({ opened, onClose, projectId, onCreate }) {
  const [sectionName, setSectionName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sectionError, setSectionError] = useState('');

  const resetFields = useCallback(() => {
    setSectionName('');
    setSectionError('');
  }, []);

  const handleClose = useCallback(() => {
    resetFields();
    onClose();
  }, [onClose, resetFields]);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();

      setSectionError('');

      const trimmed = sectionName.trim();
      if (!trimmed) {
        setSectionError('Введите название раздела');
        return;
      }

      setSubmitting(true);

      try {
        await onCreate(projectId, trimmed);

        notifications.show({
          message: 'Раздел создан',
          color: 'var(--ra-success)',
        });
        handleClose();
      } catch (err) {
        setSectionError(err.message || 'Не удалось создать раздел');
        notifications.show({
          message: err.message || 'Не удалось создать раздел',
          color: 'var(--ra-error)',
        });
      } finally {
        setSubmitting(false);
      }
    },
    [sectionName, projectId, onCreate, handleClose],
  );

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title="Новый раздел"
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
            value={sectionName}
            onChange={(e) => {
              setSectionName(e.target.value);
              setSectionError('');
            }}
            error={sectionError}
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
              {submitting ? 'Создание…' : 'Создать'}
            </Button>
          </Flex>
        </Flex>
      </form>
    </Modal>
  );
}
