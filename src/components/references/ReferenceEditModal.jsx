import { useState, useCallback, useEffect, useRef } from 'react';
import { Modal, TextInput, Textarea, FileInput, Button, Text, Group, Stack, Flex, Image } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { validateReferenceForm } from '../../utils/validation';
import { validateImageFile, isSupportedImage } from '../../utils/imageUtils';
import { createImageURL, revokeImageURL } from '../../utils/imageUtils';
import ReferenceService from '../../services/referenceService';

/**
 * ReferenceEditModal — модальное окно редактирования референса.
 * Редактирует: название, изображение, заметку, ссылку.
 * Палитра редактируется на странице ReferencePage.
 *
 * ARCHITECTURE.md §13 — features/references
 * DESIGN.md §12 — модальные окна для действий
 */

/**
 * @typedef {Object} ReferenceEditModalProps
 * @property {boolean} opened — Видимость модалки
 * @property {() => void} onClose — Закрыть модалку
 * @property {Object|null} reference — Редактируемый референс (полный объект с imageBlob)
 * @property {string|null} userId — ID текущего пользователя
 * @property {() => void} refresh — Обновить список референсов / страницу
 */

/**
 * @param {ReferenceEditModalProps} props
 */
export default function ReferenceEditModal({ opened, onClose, reference, userId, refresh }) {
  const [title, setTitle] = useState('');
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [note, setNote] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [formErrors, setFormErrors] = useState([]);

  // Ссылка на текущий preview URL для корректного освобождения при сбросе
  const previewUrlRef = useRef(null);

  /**
   * Инициализация формы при открытии модалки
   */
  const resetForm = useCallback(() => {
    // Освобождаем предыдущий preview URL
    if (previewUrlRef.current) {
      revokeImageURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    if (!reference) {
      setTitle('');
      setImage(null);
      setImagePreview(null);
      setNote('');
      setSourceUrl('');
      setFormErrors([]);
      return;
    }

    setTitle(reference.title || '');
    setImage(null);
    setNote(reference.note || '');
    setSourceUrl(reference.sourceUrl || '');
    setFormErrors([]);

    // Превью текущего изображения
    if (reference?.imageBlob) {
      const previewUrl = createImageURL(reference.imageBlob);
      previewUrlRef.current = previewUrl;
      setImagePreview(previewUrl);
    } else {
      setImagePreview(null);
    }
  }, [reference]);

  // Инициализация формы при открытии
  useEffect(() => {
    if (opened) {
      resetForm();
    }
  }, [opened, resetForm]);

  // Освобождение URL при размонтировании
  useEffect(() => {
    return () => {
      if (imagePreview) {
        revokeImageURL(imagePreview);
      }
    };
  }, [imagePreview]);

  /**
   * Обработчик выбора нового изображения
   */
  const handleImageChange = useCallback((file) => {
    setImage(file);

    // Обновляем превью
    if (imagePreview) {
      revokeImageURL(imagePreview);
    }

    if (file) {
      setImagePreview(createImageURL(file));
    } else if (reference?.imageBlob) {
      setImagePreview(createImageURL(reference.imageBlob));
    } else {
      setImagePreview(null);
    }
    setFormErrors([]);
  }, [reference, imagePreview]);

  /**
   * Обработчик сохранения
   */
  const handleSave = useCallback(async () => {
    if (!reference || !reference.id || !userId) return;

    setLoading(true);
    setFormErrors([]);

    // Валидация названия
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormErrors(['Введите название']);
      setLoading(false);
      return;
    }

    // Валидация изображения (если выбрано новое)
    if (image && !isSupportedImage(image.type)) {
      setFormErrors(['Поддерживаются форматы: JPG, PNG, WebP']);
      setLoading(false);
      return;
    }

    if (image) {
      const imageValidation = validateImageFile(image, 20 * 1024 * 1024);
      if (!imageValidation.valid) {
        setFormErrors(imageValidation.errors);
        setLoading(false);
        return;
      }
    }

    try {
      const updates = {
        title: trimmedTitle,
        note: note.trim() || undefined,
        sourceUrl: sourceUrl.trim() || undefined,
      };

      // Если выбрано новое изображение — добавляем его в обновления
      if (image) {
        updates.imageBlob = image;
        updates.imageType = image.type;
      }

      await ReferenceService.updateReference(reference.id, updates, userId);

      // Успех
      refresh();

      Notifications.show({
        title: 'Успешно',
        message: 'Референс обновлён',
        color: 'success',
        autoClose: 3000,
        withCloseButton: true,
      });

      onClose();
    } catch (e) {
      setFormErrors([e.message || 'Ошибка сохранения']);
    } finally {
      setLoading(false);
    }
  }, [reference, userId, title, image, note, sourceUrl, refresh, onClose]);

  if (!reference) return null;

  return (
    <Modal
      opened={opened}
      onClose={() => { if (!loading) { onClose(); } }}
      title="Редактировать референс"
      size="lg"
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
      <Stack gap="md">
        {/* Превью изображения */}
        <Flex direction="column" gap="sm">
          <Text c="textMuted" size="xs">
            Текущее изображение
          </Text>
          {imagePreview ? (
            <Image
              src={imagePreview}
              alt={reference.title}
              style={{
                maxWidth: '100%',
                maxHeight: 200,
                objectFit: 'contain',
                borderRadius: 6,
                backgroundColor: 'var(--ra-bg-elevated)',
              }}
            />
          ) : (
            <Text c="textMuted" size="sm">
              Изображение отсутствует
            </Text>
          )}
        </Flex>

        {/* Выбор нового изображения */}
        <FileInput
          label="Новое изображение (необязательно)"
          placeholder="Выберите JPG, PNG или WEBP"
          accept="image/jpeg,image/png,image/webp"
          value={image}
          onChange={handleImageChange}
          error={formErrors.some(e => e.includes('Изображение')) ? 'Ошибка изображения' : null}
        />

        {/* Название */}
        <TextInput
          label="Название *"
          placeholder="Введите название референса"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={!title.trim() && formErrors.some(e => e.includes('Название')) ? 'Введите название' : null}
        />

        {/* Заметка */}
        <Textarea
          label="Заметка"
          placeholder="Добавьте заметку (необязательно)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          resize="vertical"
          minRows={3}
          maxRows={6}
        />

        {/* URL источника */}
        <TextInput
          label="Источник"
          placeholder="Ссылка на источник (необязательно)"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          error={sourceUrl && formErrors.some(e => e.includes('URL')) ? 'Введите корректный URL' : null}
        />

        {/* Ошибки валидации */}
        {formErrors.length > 0 && (
          <Stack gap="xs">
            {formErrors.map((err, i) => (
              <Text key={i} c="var(--ra-error)" size="sm">
                {err}
              </Text>
            ))}
          </Stack>
        )}

        {/* Кнопки */}
        <Group justify="flex-end" mt="md">
          <Button
            onClick={() => { onClose(); }}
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
            onClick={handleSave}
            disabled={loading}
          >
            Сохранить
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
