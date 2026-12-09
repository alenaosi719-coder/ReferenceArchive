import { useState, useCallback } from 'react';
import { Modal, TextInput, Button, Flex } from '@mantine/core';
import { notifications } from '@mantine/notifications';

/**
 * CreateProjectModal — модальное окно создания проекта с первым разделом.
 *
 * Принимает onCreate из Sidebar (который получил его из AppLayout → useProjects).
 * Вызывает ProjectService.createProjectWithSection() внутри useProjects.create().
 *
 * Состояния:
 * - default → два поля ввода, кнопка «Создать»
 * - submitting → кнопка disabled + Loader
 * - error → сообщения об ошибке, поля и значения сохраняются
 *
 * ARCHITECTURE.md §6.5
 */

export default function CreateProjectModal({ opened, onClose, onCreate }) {
  const [projectName, setProjectName] = useState('');
  const [sectionName, setSectionName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [projectError, setProjectError] = useState('');
  const [sectionError, setSectionError] = useState('');

  const resetFields = useCallback(() => {
    setProjectName('');
    setSectionName('');
    setProjectError('');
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

      // Сброс ошибок валидации
      setProjectError('');
      setSectionError('');

      const trimmedProject = projectName.trim();
      const trimmedSection = sectionName.trim();

      // Клиентская валидация
      let hasError = false;

      if (!trimmedProject) {
        setProjectError('Введите название проекта');
        hasError = true;
      }
      if (!trimmedSection) {
        setSectionError('Введите название раздела');
        hasError = true;
      }

      if (hasError) {
        return;
      }

      setSubmitting(true);

      try {
        const result = await onCreate(trimmedProject, trimmedSection);

        if (result.success) {
          notifications.show({
            message: 'Проект создан',
            color: 'var(--ra-success)',
          });
          handleClose();
        } else {
          notifications.show({
            message: result.error || 'Ошибка создания проекта',
            color: 'var(--ra-error)',
          });
          // Поля и значения сохраняются, модалка не закрывается
        }
      } catch {
        notifications.show({
          message: 'Ошибка создания проекта',
          color: 'var(--ra-error)',
        });
      } finally {
        setSubmitting(false);
      }
    },
    [projectName, sectionName, onCreate, handleClose],
  );

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title="Новый проект"
      centered
      size="sm"
      closeOnEscape
      closeOnClickOutside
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
            value={projectName}
            onChange={(e) => {
              setProjectName(e.target.value);
              setProjectError('');
            }}
            error={projectError}
            required
            autoFocus
            data-autofocus
            styles={{
              input: { height: '36px' },
            }}
          />

          <TextInput
            label="Название первого раздела"
            placeholder="Введите название"
            value={sectionName}
            onChange={(e) => {
              setSectionName(e.target.value);
              setSectionError('');
            }}
            error={sectionError}
            required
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
