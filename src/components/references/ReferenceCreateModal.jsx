import { useState, useCallback, useEffect } from 'react';
import { Modal, TextInput, Textarea, FileInput, Button, Text, Group, Stack, Flex } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { validateReferenceForm } from '../../utils/validation';
import { validateImageFile, isSupportedImage } from '../../utils/imageUtils';
import { extractPaletteFromImage } from '../../utils/paletteUtils';
import ReferenceService from '../../services/referenceService';

/**
 * ReferenceCreateModal — модальное окно создания референса.
 *
 * Открывается из Topbar при клике на кнопку «+».
 * Валидирует ввод через validateReferenceForm и validateImageFile.
 * Сохраняет референс через ReferenceService.createReference().
 * После успешного сохранения закрывает модалку и обновляет библиотеку.
 *
 * ARCHITECTURE.md §13 — features/references
 * DESIGN.md §12 — модальные окна для действий
 */

/**
 * @typedef {Object} ReferenceCreateModalProps
 * @property {boolean} opened — Видимость модалки
 * @property {() => void} onClose — Закрыть модалку
 * @property {string|null} projectId — ID выбранного проекта
 * @property {string|null} sectionId — ID выбранного раздела
 * @property {string|null} userId — ID текущего пользователя
 * @property {() => void} refresh — Обновить список референсов
 */

/**
 * @param {ReferenceCreateModalProps} props
 */
export default function ReferenceCreateModal({ opened, onClose, projectId, sectionId, userId, refresh }) {
  const [title, setTitle] = useState('');
  const [image, setImage] = useState(null);
  const [note, setNote] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [palette, setPalette] = useState([]);
  const [paletteExtractionError, setPaletteExtractionError] = useState(null);

  /**
   * Проверка доступности создания: нужны выбранные проект и раздел
   */
  const isAvailable = !!(projectId && sectionId && userId);

  /**
   * Очистка формы
   */
  const resetForm = useCallback(() => {
    setTitle('');
    setImage(null);
    setNote('');
    setSourceUrl('');
    setFormErrors([]);
    setPalette([]);
    setPaletteExtractionError(null);
  }, []);

  /**
   * Извлечение палитры из изображения
   */
  const extractPalette = useCallback(async (file) => {
    if (!file) {
      setPalette([]);
      setPaletteExtractionError(null);
      return;
    }

    try {
      const extractedPalette = await extractPaletteFromImage(file);
      setPalette(extractedPalette);
      setPaletteExtractionError(null);
    } catch (e) {
      console.warn('[ReferenceCreateModal] Ошибка извлечения палитры:', e.message);
      setPalette([]);
      setPaletteExtractionError(e.message || 'Не удалось извлечь палитру');
    }
  }, []);

  // Автоматическое извлечение палитры при загрузке изображения
  useEffect(() => {
    if (image) {
      extractPalette(image);
    } else {
      setPalette([]);
      setPaletteExtractionError(null);
    }
  }, [image, extractPalette]);

  /**
   * Обработчик сохранения
   */
  const handleSave = useCallback(async () => {
    if (!isAvailable) return;

    setLoading(true);
    setFormErrors([]);

    // Валидация формы
    const formValidation = validateReferenceForm({ image, title, sourceUrl });
    if (!formValidation.valid) {
      setFormErrors(formValidation.errors);
      setLoading(false);
      return;
    }

    // Валидация изображения (MIME-тип и размер)
    const imageValidation = validateImageFile(image, 20 * 1024 * 1024); // 20 MB
    if (!imageValidation.valid) {
      setFormErrors(prev => [...prev, ...imageValidation.errors]);
      setLoading(false);
      return;
    }

    try {
      await ReferenceService.createReference(
        {
          image,
          title,
          projectId,
          sectionId,
          note: note || undefined,
          sourceUrl: sourceUrl || undefined,
          palette: palette.length > 0 ? palette : undefined,
        },
        userId,
      );

      // Успех: закрыть модалку, обновить библиотеку, показать уведомление
      resetForm();
      onClose();
      refresh();

      Notifications.show({
        title: 'Успешно',
        message: 'Референс добавлен в библиотеку',
        color: 'success',
        autoClose: 3000,
        withCloseButton: true,
      });
    } catch (e) {
      setFormErrors([e.message || 'Ошибка сохранения']);
    } finally {
      setLoading(false);
    }
  }, [image, title, note, sourceUrl, projectId, sectionId, userId, isAvailable, resetForm, onClose, refresh]);

  return (
    <Modal
      opened={opened}
      onClose={() => { if (!loading) { onClose(); resetForm(); } }}
      title="Добавить референс"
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
        {/* Ошибка: проект или раздел не выбраны */}
        {!isAvailable && (
          <Text c="var(--ra-error)" size="sm">
            Выберите проект и раздел перед добавлением референса.
          </Text>
        )}

        {/* Изображение */}
        <FileInput
          label="Изображение *"
          placeholder="Выберите JPG, PNG или WEBP"
          accept="image/jpeg,image/png,image/webp"
          value={image}
          onChange={(file) => {
            setImage(file);
            setFormErrors([]);
          }}
          disabled={!isAvailable}
          error={!image ? 'Добавьте изображение' : formErrors.some(e => e.includes('Изображение')) ? 'Ошибка изображения' : null}
        />

        {/* Название */}
        <TextInput
          label="Название *"
          placeholder="Введите название референса"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={!isAvailable}
          error={!title.trim() && formErrors.some(e => e.includes('Название')) ? 'Введите название' : null}
        />

        {/* Заметка */}
        <Textarea
          label="Заметка"
          placeholder="Добавьте заметку (необязательно)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={!isAvailable}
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
          disabled={!isAvailable}
          error={sourceUrl && formErrors.some(e => e.includes('URL')) ? 'Введите корректный URL' : null}
        />

        {/* Автоматическая палитра */}
        {image && (
          <Stack gap="sm">
            <Text c="textSecondary" size="sm" weight={500}>
              Цветовая палитра
            </Text>
            {palette.length > 0 ? (
              <Flex gap="8">
                {palette.map((color) => (
                  <Flex
                    key={color.id}
                    direction="column"
                    align="center"
                    gap="4"
                  >
                    <Flex
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 6,
                        backgroundColor: color.hex,
                        border: '1px solid var(--ra-border-default)',
                      }}
                      title={color.hex}
                    />
                    <Text c="textMuted" size="xs" style={{ fontFamily: 'monospace' }}>
                      {color.hex}
                    </Text>
                  </Flex>
                ))}
              </Flex>
            ) : paletteExtractionError ? (
              <Text c="var(--ra-warning)" size="xs">
                {paletteExtractionError}
              </Text>
            ) : null}
          </Stack>
        )}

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
            onClick={() => { onClose(); resetForm(); }}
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
            disabled={!isAvailable || loading}
          >
            Сохранить
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
