/**
 * ReferencePage — страница просмотра референса.
 *
 * Split layout (DESIGN.md §8):
 * - Левая часть: большое изображение (object-fit: contain) на тёмном фоне.
 *   Стрелки навигации слева и справа от области просмотра изображения.
 *   Стрелки фиксированы по краям viewport-контейнера, не зависят от пропорций.
 * - Правая часть: название, дата создания, заметка, URL источника
 *
 * Управление Object URL:
 * - URL создаётся и revokes в одном useEffect через ref.
 * - Старый URL revokes ДО создания нового — без промежуточных пустых состояний.
 * - При размонтировании — cleanup revokes текущий URL.
 *
 * Состояния:
 * - loading → Loader по центру
 * - error → сообщение об ошибке + кнопка возврата
 * - ref не найден → сообщение
 * - imageBlob отсутствует → понятное сообщение с причиной
 * - success → split layout
 *
 * ARCHITECTURE.md §13 — pages
 * DESIGN.md §8 — страница просмотра референса
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Flex, Text, Loader, Button, ActionIcon } from '@mantine/core';
import { ArrowLeft, ExternalLink, ChevronLeft, ChevronRight, Pencil, Trash2, Palette, Save, X } from 'lucide-react';
import { useAuth } from '../app/AuthProvider';
import ReferenceService from '../services/referenceService';
import { createImageURL, revokeImageURL } from '../utils/imageUtils';
import ReferenceEditModal from '../components/references/ReferenceEditModal';
import DeleteConfirmModal from '../components/references/DeleteConfirmModal';
import PaletteEditor from '../components/palette/PaletteEditor';
import { markPaletteAsManual, normalizePaletteMeta, isPaletteReadyForSave, MAX_PALETTE_COLORS } from '../utils/paletteUtils';
import { Notifications } from '@mantine/notifications';

export default function ReferencePage() {
  const { referenceId, projectId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { userId } = useAuth();

  // Текущий selected sectionId из URL (если пользователь перешёл из конкретного раздела)
  const currentSectionId = searchParams.get('section');

  // ------------------------------------------------------------------
  // Состояния референса
  // ------------------------------------------------------------------

  const [reference, setReference] = useState(null);
  const [imageSrc, setImageSrc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Состояние редактирования
  const [editingRef, setEditingRef] = useState(null);

  // Состояние удаления
  const [deletingRef, setDeletingRef] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // ------------------------------------------------------------------
  // Состояние редактирования палитры
  // ------------------------------------------------------------------

  const [paletteEditing, setPaletteEditing] = useState(false);
  const [palette, setPalette] = useState([]);
  const [paletteMeta, setPaletteMeta] = useState(null);
  const [savingPalette, setSavingPalette] = useState(false);
  const [paletteSaveError, setPaletteSaveError] = useState(null);

  // ------------------------------------------------------------------
  // Состояние eyedropper (пипетка)
  // ------------------------------------------------------------------

  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [selectedPixelHex, setSelectedPixelHex] = useState(null);
  const [eyedropperError, setEyedropperError] = useState(null);

  // Ref к изображению для извлечения пикселя
  const imageRef = useRef(null);

  // ------------------------------------------------------------------
  // URL возврата в библиотеку
  // Формирует адрес, по которому должен вернуться пользователь при нажатии «Назад».
  // Приоритет: currentSectionId из URL → reference.sectionId → обзор разделов.
  // ------------------------------------------------------------------

  const getBackUrl = useCallback(() => {
    const sectionId = currentSectionId || reference?.sectionId;
    if (sectionId) {
      return `/projects/${projectId}?section=${sectionId}`;
    }
    return `/projects/${projectId}`;
  }, [projectId, currentSectionId, reference]);

  const handleBack = useCallback(() => {
    navigate(getBackUrl());
  }, [navigate, getBackUrl]);

  const handleDeleteClick = useCallback(() => {
    if (!reference) return;
    setDeletingRef(reference);
  }, [reference]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deletingRef || !userId) return;

    setDeleting(true);
    try {
      await ReferenceService.deleteReference(deletingRef.id, userId);

      Notifications.show({
        title: 'Успешно',
        message: 'Референс удалён',
        color: 'success',
        autoClose: 3000,
        withCloseButton: true,
      });

      // Освобождаем Object URL текущего изображения
      if (imageUrlRef.current) {
        revokeImageURL(imageUrlRef.current);
        imageUrlRef.current = null;
      }
      setImageSrc(null);

      // Возвращаем пользователя в библиотеку
      navigate(getBackUrl());
    } catch (e) {
      Notifications.show({
        title: 'Ошибка',
        message: e.message || 'Не удалось удалить референс',
        color: 'error',
        autoClose: 4000,
        withCloseButton: true,
      });
    } finally {
      setDeleting(false);
      setDeletingRef(null);
    }
  }, [deletingRef, userId, navigate, getBackUrl]);

  const handleDeleteCancel = useCallback(() => {
    setDeletingRef(null);
  }, []);

  // ------------------------------------------------------------------
  // Палитра: открыть режим редактирования
  // ------------------------------------------------------------------

  const handlePaletteEditOpen = useCallback(() => {
    if (!reference) return;
    setPalette(Array.isArray(reference.palette) ? reference.palette : []);
    setPaletteMeta(normalizePaletteMeta(reference.paletteMeta));
    setPaletteEditing(true);
    setPaletteSaveError(null);
  }, [reference]);

  const handlePaletteEditClose = useCallback(() => {
    setPaletteEditing(false);
    setPaletteSaveError(null);
  }, []);

  // ------------------------------------------------------------------
  // Палитра: изменение
  // ------------------------------------------------------------------

  const handlePaletteChange = useCallback((newPalette) => {
    setPalette(newPalette);
    setPaletteMeta((prev) => markPaletteAsManual(prev || undefined));
    setPaletteSaveError(null);
  }, []);

  // ------------------------------------------------------------------
  // Палитра: сохранение
  // ------------------------------------------------------------------

  const handlePaletteSave = useCallback(async () => {
    if (!reference || !userId) return;

    setSavingPalette(true);
    setPaletteSaveError(null);

    // Валидация
    const validation = isPaletteReadyForSave(palette);
    if (!validation.valid) {
      setPaletteSaveError(validation.error);
      setSavingPalette(false);
      return;
    }

    try {
      await ReferenceService.updateReference(reference.id, { palette, paletteMeta }, userId);

      // Обновляем локальное состояние reference
      setReference((prev) => ({
        ...prev,
        palette,
        paletteMeta,
        updatedAt: new Date().toISOString(),
      }));

      Notifications.show({
        title: 'Успешно',
        message: 'Палитра сохранена',
        color: 'success',
        autoClose: 3000,
        withCloseButton: true,
      });

      handlePaletteEditClose();
    } catch (e) {
      setPaletteSaveError(e.message || 'Не удалось сохранить палитру');
    } finally {
      setSavingPalette(false);
    }
  }, [reference, userId, palette, paletteMeta, handlePaletteEditClose]);

  const handlePaletteCancel = useCallback(() => {
    handlePaletteEditClose();
  }, [handlePaletteEditClose]);

  // ------------------------------------------------------------------
  // Eyedropper: извлечение цвета пикселя
  // ------------------------------------------------------------------

  const currentPaletteCount = Array.isArray(palette) ? palette.length : 0;
  const isPaletteFull = currentPaletteCount >= MAX_PALETTE_COLORS;

  /**
   * Извлекает HEX-цвет из пикселя оригинального изображения по координатам клика.
   * Учитывает object-fit: contain, масштабирование и padding.
   */
  const extractPixelColor = useCallback((clientX, clientY) => {
    const img = imageRef.current;
    if (!img || !img.complete || !img.naturalWidth) {
      setEyedropperError('Изображение не загружено');
      return;
    }

    const rect = img.getBoundingClientRect();

    // Защита от нулевого размера
    if (!rect.width || !rect.height) {
      setEyedropperError('Не удалось определить размер изображения');
      return;
    }

    // Координаты клика относительно элемента img
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;

    // Проверка: клик внутри элемента img
    if (clickX < 0 || clickX > rect.width || clickY < 0 || clickY > rect.height) {
      return; // Клик за пределами
    }

    const naturalWidth = img.naturalWidth;
    const naturalHeight = img.naturalHeight;

    // Масштабирование: object-fit: contain масштабирует по меньшей оси
    const scaleX = rect.width / naturalWidth;
    const scaleY = rect.height / naturalHeight;
    const scale = Math.min(scaleX, scaleY);

    // Реальные размеры изображения с учетом масштабирования
    const actualWidth = naturalWidth * scale;
    const actualHeight = naturalHeight * scale;

    // Смещение (padding) из-за центрирования
    const offsetX = (rect.width - actualWidth) / 2;
    const offsetY = (rect.height - actualHeight) / 2;

    // Проверка: клик в области padding (не в изображении)
    if (clickX < offsetX || clickX > offsetX + actualWidth || clickY < offsetY || clickY > offsetY + actualHeight) {
      return; // Клик по свободному полю
    }

    // Координаты внутри изображения (0..actualWidth, 0..actualHeight)
    const imageX = clickX - offsetX;
    const imageY = clickY - offsetY;

    // Перевод в координаты оригинального изображения
    const pixelX = Math.round((imageX / actualWidth) * naturalWidth);
    const pixelY = Math.round((imageY / actualHeight) * naturalHeight);

    // Ограничиваем границы
    const clampedX = Math.max(0, Math.min(naturalWidth - 1, pixelX));
    const clampedY = Math.max(0, Math.min(naturalHeight - 1, pixelY));

    // Создаём canvas и извлекаем пиксель
    try {
      const canvas = document.createElement('canvas');
      canvas.width = naturalWidth;
      canvas.height = naturalHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        setEyedropperError('Не удалось создать контекст canvas');
        return;
      }

      ctx.drawImage(img, 0, 0, naturalWidth, naturalHeight);

      const pixelData = ctx.getImageData(clampedX, clampedY, 1, 1).data;
      const r = pixelData[0];
      const g = pixelData[1];
      const b = pixelData[2];
      const a = pixelData[3];

      // Прозрачные пиксели пропускаем
      if (a < 128) {
        setEyedropperError('Выбранная область прозрачная');
        return;
      }

      const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
      setSelectedPixelHex(hex);
      setEyedropperError(null);
    } catch (e) {
      console.error('[ReferencePage] Ошибка извлечения пикселя:', e);
      setEyedropperError('Не удалось получить цвет пикселя');
    }
  }, []);

  const handleImageClick = useCallback((e) => {
    if (!eyedropperActive) return;
    extractPixelColor(e.clientX, e.clientY);
  }, [eyedropperActive, extractPixelColor]);

  const handleEyedropperStart = useCallback(() => {
    setEyedropperActive(true);
    setSelectedPixelHex(null);
    setEyedropperError(null);
  }, []);

  const handleEyedropperCancel = useCallback(() => {
    setEyedropperActive(false);
    setSelectedPixelHex(null);
    setEyedropperError(null);
  }, []);

  const handleEyedropperAddColor = useCallback(() => {
    if (!selectedPixelHex) return;

    // Защита от неинициализированного state
    const currentPalette = Array.isArray(palette) ? palette : [];

    setEyedropperActive(false);
    setSelectedPixelHex(null);

    const newPalette = [...currentPalette, {
      id: crypto.randomUUID(),
      hex: selectedPixelHex,
      source: 'manual',
    }];

    if (newPalette.length > MAX_PALETTE_COLORS) {
      setEyedropperError(`Палитра уже содержит ${MAX_PALETTE_COLORS} цветов`);
      return;
    }

    setPalette(newPalette);
    setPaletteMeta((prev) => markPaletteAsManual(prev || undefined));
  }, [selectedPixelHex, palette]);

  // ------------------------------------------------------------------
  // Состояние навигации
  // ------------------------------------------------------------------

  const [sortedReferences, setSortedReferences] = useState([]);
  const currentIndex = sortedReferences.findIndex((r) => r.id === referenceId);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < sortedReferences.length - 1;

  // ------------------------------------------------------------------
  // Загрузка списка референсов для навигации
  // ------------------------------------------------------------------

  useEffect(() => {
    if (!reference) return;

    async function loadNavigationList() {
      try {
        let refs = [];

        if (reference.sectionId) {
          refs = await ReferenceService.getAllBySection(reference.sectionId, userId);
        } else {
          refs = await ReferenceService.getAllByProject(reference.projectId, userId);
        }

        // Сортировка: новые сначала (по createdAt), при равенстве — по id
        const sorted = [...refs].sort((a, b) => {
          const dateCmp = (b.createdAt || '').localeCompare(a.createdAt || '');
          if (dateCmp !== 0) return dateCmp;
          return (b.id || '').localeCompare(a.id || '');
        });

        setSortedReferences(sorted);
      } catch {
        // Не критично — навигация не будет работать, но референс отображается
      }
    }

    loadNavigationList();
  }, [reference, userId, referenceId]);

  // ------------------------------------------------------------------
  // Загрузка референса и управление Object URL
  // ------------------------------------------------------------------

  // Ref для хранения текущего URL изображения.
  // Позволяет revokes старый URL ДО создания нового — в пределах одного эффекта,
  // без trigger cleanup-эффектов и промежуточных пустых состояний.
  const imageUrlRef = useRef(null);

  // Флаг для отмены предыдущих асинхронных запросов при смене referenceId.
  // Каждый mount эффекта создаёт новый flag. Cleanup устанавливает flag в true,
  // что предотвращает перезапись состояния устаревшим результатом.
  const cancelledRef = useRef(false);

  // Cleanup при unmount — revokes URL
  useEffect(() => {
    return () => {
      if (imageUrlRef.current) {
        revokeImageURL(imageUrlRef.current);
        imageUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    // Сбрасываем flag при каждом новом referenceId/userId
    cancelledRef.current = false;

    // Cleanup — отменяем предыдущий запрос
    return () => {
      cancelledRef.current = true;
    };
  }, [referenceId, userId]);

  useEffect(() => {
    if (!referenceId || !userId) {
      setLoading(false);
      return;
    }

    // Функция загрузки одного референса
    async function load() {
      setLoading(true);
      setError(null);

      try {
        const ref = await ReferenceService.getReferenceById(referenceId, userId);

        // Проверяем, не был ли запрос отменён
        if (cancelledRef.current) return;

        // Проверка: imageBlob существует
        if (!ref?.imageBlob) {
          if (cancelledRef.current) return;
          console.warn(
            `[ReferencePage] imageBlob отсутствует для референса "${ref?.title}" (${referenceId}).`,
            'Поле imageBlob:', ref?.imageBlob,
            'Все поля:', Object.keys(ref || {})
          );
          setError('Изображение не найдено в хранилище');
          setReference(ref);
          setLoading(false);
          return;
        }

        setReference(ref);

        // Revokes URL предыдущего референса ДО создания нового.
        // imageUrlRef.current — это URL текущего изображения.
        // Он revokes в одном потоке, без trigger React-эффектов.
        if (imageUrlRef.current) {
          revokeImageURL(imageUrlRef.current);
        }

        // Создаём URL для нового Blob
        const newUrl = createImageURL(ref.imageBlob);
        imageUrlRef.current = newUrl;

        // Обновляем state — это единственный setState после createImageURL
        setImageSrc(newUrl);
        setLoading(false);
      } catch (e) {
        if (cancelledRef.current) return;

        console.error('[ReferencePage] Ошибка загрузки референса:', e);
        setError(e.message || 'Ошибка загрузки референса');
        setLoading(false);
      }
    }

    load();
  }, [referenceId, userId]);

  // ------------------------------------------------------------------
  // Форматирование даты
  // ------------------------------------------------------------------

  const formatDate = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  // ------------------------------------------------------------------
  // Валидация URL для отображения ссылки
  // ------------------------------------------------------------------

  const isValidUrl = (str) => {
    if (!str || typeof str !== 'string') return false;
    try {
      new URL(str.trim());
      return true;
    } catch {
      return false;
    }
  };

  const cleanUrl = (str) => str?.trim();

  // ------------------------------------------------------------------
  // Навигация: предыдущий / следующий
  // ------------------------------------------------------------------

  const handlePrev = useCallback(() => {
    if (!hasPrev || currentIndex < 0) return;
    const prevRef = sortedReferences[currentIndex - 1];
    if (prevRef) {
      navigate(`/projects/${prevRef.projectId}/references/${prevRef.id}`);
    }
  }, [hasPrev, currentIndex, sortedReferences, navigate]);

  const handleNext = useCallback(() => {
    if (!hasNext || currentIndex < 0) return;
    const nextRef = sortedReferences[currentIndex + 1];
    if (nextRef) {
      navigate(`/projects/${nextRef.projectId}/references/${nextRef.id}`);
    }
  }, [hasNext, currentIndex, sortedReferences, navigate]);

  // ------------------------------------------------------------------
  // Состояние: загрузка
  // ------------------------------------------------------------------

  if (loading) {
    return (
      <Flex
        direction="column"
        align="center"
        justify="center"
        style={{
          height: '100%',
          backgroundColor: 'var(--ra-bg-main)',
        }}
      >
        <Loader size="md" />
        <Text c="textMuted" size="sm" mt="md">
          Загрузка референса…
        </Text>
      </Flex>
    );
  }

  // ------------------------------------------------------------------
  // Состояние: ошибка
  // ------------------------------------------------------------------

  if (error) {
    return (
      <Flex
        direction="column"
        align="center"
        justify="center"
        style={{
          height: '100%',
          backgroundColor: 'var(--ra-bg-main)',
          gap: '16px',
        }}
      >
        <Text className="empty-state-title" c="error">
          {error}
        </Text>
        <Button
          leftSection={<ArrowLeft size={16} />}
          variant="subtle"
          onClick={handleBack}
        >
          Вернуться назад
        </Button>
      </Flex>
    );
  }

  // ------------------------------------------------------------------
  // Состояние: референс не найден
  // ------------------------------------------------------------------

  if (!reference) {
    return (
      <Flex
        direction="column"
        align="center"
        justify="center"
        style={{
          height: '100%',
          backgroundColor: 'var(--ra-bg-main)',
          gap: '16px',
        }}
      >
        <Text className="empty-state-title" c="textPrimary">
          Референс не найден
        </Text>
        <Button
          leftSection={<ArrowLeft size={16} />}
          variant="subtle"
          onClick={handleBack}
        >
          Вернуться назад
        </Button>
      </Flex>
    );
  }

  // ------------------------------------------------------------------
  // Основной рендер: split layout
  // ------------------------------------------------------------------

  return (
    <Flex
      direction="column"
      style={{
        height: '100%',
        backgroundColor: 'var(--ra-bg-main)',
      }}
    >
      {/* Верхняя панель */}
      <Flex
        align="center"
        style={{
          height: 56,
          padding: '0 24px',
          backgroundColor: 'var(--ra-bg-surface)',
          borderBottom: '1px solid var(--ra-border-default)',
          flexShrink: 0,
          justifyContent: 'space-between',
        }}
      >
        {/* Кнопка «Назад» — всегда ведёт в библиотеку с сохранением контекста */}
        <Button
          leftSection={<ArrowLeft size={16} />}
          size="sm"
          onClick={handleBack}
          style={{
            backgroundColor: 'transparent',
            color: '#F2EEF2',
            borderColor: 'transparent',
            height: 36,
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
          Назад
        </Button>

        {/* Счётчик референсов */}
        {sortedReferences.length > 0 && (
          <Text c="textMuted" size="sm">
            {currentIndex >= 0 ? currentIndex + 1 : 0} / {sortedReferences.length}
          </Text>
        )}
      </Flex>

      {/* Split layout: изображение + информация */}
      <Flex
        direction="row"
        style={{
          flex: 1,
          overflow: 'hidden',
        }}
      >
        {/* Область изображения с фиксированными стрелками */}
        <div
          style={{
            flex: 1,
            overflow: 'hidden',
            backgroundColor: 'var(--ra-bg-main)',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Верхняя панель навигации — всегда в верхней части области просмотра */}
          {hasPrev || hasNext ? (
            <div
              style={{
                position: 'absolute',
                top: 12,
                left: 0,
                right: 0,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                zIndex: 10,
                pointerEvents: 'none',
              }}
            >
              {/* Левая стрелка */}
              <div style={{ pointerEvents: 'auto' }}>
                {hasPrev && (
                  <button
                    onClick={handlePrev}
                    style={{
                      width: 40,
                      height: 40,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(11, 11, 14, 0.6)',
                      border: '1px solid rgba(57, 49, 61, 0.8)',
                      borderRadius: 6,
                      color: 'var(--ra-text-secondary)',
                      cursor: 'pointer',
                      transition: 'color 0.2s, background 0.2s, border-color 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'var(--ra-accent-secondary)';
                      e.currentTarget.style.background = 'rgba(11, 11, 14, 0.9)';
                      e.currentTarget.style.borderColor = 'var(--ra-accent-secondary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'var(--ra-text-secondary)';
                      e.currentTarget.style.background = 'rgba(11, 11, 14, 0.6)';
                      e.currentTarget.style.borderColor = 'rgba(57, 49, 61, 0.8)';
                    }}
                    aria-label="Предыдущий референс"
                  >
                    <ChevronLeft size={20} />
                  </button>
                )}
              </div>

              {/* Правая стрелка */}
              <div style={{ pointerEvents: 'auto' }}>
                {hasNext && (
                  <button
                    onClick={handleNext}
                    style={{
                      width: 40,
                      height: 40,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(11, 11, 14, 0.6)',
                      border: '1px solid rgba(57, 49, 61, 0.8)',
                      borderRadius: 6,
                      color: 'var(--ra-text-secondary)',
                      cursor: 'pointer',
                      transition: 'color 0.2s, background 0.2s, border-color 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'var(--ra-accent-secondary)';
                      e.currentTarget.style.background = 'rgba(11, 11, 14, 0.9)';
                      e.currentTarget.style.borderColor = 'var(--ra-accent-secondary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'var(--ra-text-secondary)';
                      e.currentTarget.style.background = 'rgba(11, 11, 14, 0.6)';
                      e.currentTarget.style.borderColor = 'rgba(57, 49, 61, 0.8)';
                    }}
                    aria-label="Следующий референс"
                  >
                    <ChevronRight size={20} />
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {/* Изображение */}
          {imageSrc ? (
            <img
              ref={imageRef}
              src={imageSrc}
              alt={reference.title}
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
                borderRadius: 8,
                cursor: eyedropperActive ? 'crosshair' : 'default',
                transition: 'cursor 0.2s',
              }}
              onClick={handleImageClick}
            />
          ) : (
            <Text c="textMuted" size="sm">
              Изображение недоступно
            </Text>
          )}
        </div>

        {/* Правая часть: информация */}
        <Flex
          direction="column"
          style={{
            width: 380,
            flexShrink: 0,
            overflow: 'auto',
            backgroundColor: 'var(--ra-bg-surface)',
            borderLeft: '1px solid var(--ra-border-subtle)',
            padding: 32,
            gap: 24,
          }}
        >
          {/* Заголовок с кнопками редактирования и удаления */}
          <Flex align="center" justify="space-between" gap="12">
            <Text
              className="library-project-title"
              c="textPrimary"
              style={{
                fontSize: '24px',
                fontWeight: 400,
                lineHeight: '1.3',
                margin: 0,
                flex: 1,
              }}
            >
              {reference.title}
            </Text>
            <Flex gap="6">
              <ActionIcon
                variant="subtle"
                color="textSecondary"
                size="md"
                style={{ color: 'var(--ra-text-muted)' }}
                onClick={() => setEditingRef(reference)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--ra-text-primary)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--ra-text-muted)';
                }}
                aria-label="Редактировать"
              >
                <Pencil size={16} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="error"
                size="md"
                style={{ color: 'var(--ra-text-muted)' }}
                onClick={handleDeleteClick}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--ra-error)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--ra-text-muted)';
                }}
                aria-label="Удалить"
              >
                <Trash2 size={16} />
              </ActionIcon>
            </Flex>
          </Flex>

          {/* Дата создания */}
          <Text c="textMuted" size="xs">
            {formatDate(reference.createdAt)}
          </Text>

          {/* Заметка */}
          {reference.note && (
            <Flex direction="column" gap="xs">
              <Text c="textSecondary" size="sm" weight={500}>
                Заметка
              </Text>
              <Text c="textPrimary" size="sm" style={{ whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>
                {reference.note}
              </Text>
            </Flex>
          )}

          {/* URL источника */}
          {isValidUrl(reference.sourceUrl) && (
            <Flex direction="column" gap="xs">
              <Text c="textSecondary" size="sm" weight={500}>
                Источник
              </Text>
              <a
                href={cleanUrl(reference.sourceUrl)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: 'var(--ra-accent-secondary)',
                  fontSize: '14px',
                  textDecoration: 'none',
                  display: 'flex',
                  alignContent: 'center',
                  gap: 6,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.textDecoration = 'underline';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.textDecoration = 'none';
                }}
              >
                {cleanUrl(reference.sourceUrl)}
                <ExternalLink size={14} />
              </a>
            </Flex>
          )}

          {/* Цветовая палитра */}
          <Flex direction="column" gap="xs">
            <Flex align="center" justify="space-between">
              <Text c="textSecondary" size="sm" weight={500}>
                Палитра
              </Text>
              {!paletteEditing ? (
                <ActionIcon
                  variant="subtle"
                  size="sm"
                  style={{ color: 'var(--ra-text-muted)' }}
                  onClick={handlePaletteEditOpen}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--ra-text-primary)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--ra-text-muted)'; }}
                  aria-label="Редактировать палитру"
                >
                  <Pencil size={14} />
                </ActionIcon>
              ) : (
                <Text c="textMuted" size="xs">
                  Редактирование
                </Text>
              )}
            </Flex>

            {/* Режим просмотра */}
            {!paletteEditing && reference.palette && reference.palette.length > 0 && (
              <Flex gap="8" wrap="wrap">
                {reference.palette.map((color) => (
                  <Flex
                    key={color.id}
                    direction="column"
                    align="center"
                    gap="4"
                    style={{ flexShrink: 0, minWidth: 0 }}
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
            )}

            {/* Режим редактирования */}
            {paletteEditing && (
              <>
                {paletteSaveError && (
                  <Text c="var(--ra-error)" size="xs">
                    {paletteSaveError}
                  </Text>
                )}
                {eyedropperError && (
                  <Text c="var(--ra-error)" size="xs">
                    {eyedropperError}
                  </Text>
                )}
                {eyedropperActive && (
                  <Flex direction="column" gap="xs">
                    <Text c="textSecondary" size="xs" weight={500}>
                      👆 Нажмите на изображение для выбора цвета
                    </Text>
                    {selectedPixelHex && (
                      <Flex gap="8" align="center">
                        <Flex
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 4,
                            backgroundColor: selectedPixelHex,
                            border: '1px solid var(--ra-border-default)',
                          }}
                        />
                        <Text c="textPrimary" size="sm" style={{ fontFamily: 'monospace' }}>
                          {selectedPixelHex}
                        </Text>
                        <Button
                          size="xs"
                          onClick={handleEyedropperAddColor}
                          disabled={isPaletteFull}
                          style={{
                            backgroundColor: '#641E35',
                            color: '#F2EEF2',
                            borderColor: 'transparent',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--ra-accent-primary-subtle)';
                            e.currentTarget.style.borderColor = 'var(--ra-accent-primary-subtle)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = '#641E35';
                            e.currentTarget.style.borderColor = 'transparent';
                          }}
                        >
                          Добавить
                        </Button>
                        <Button
                          size="xs"
                          onClick={handleEyedropperCancel}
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
                      </Flex>
                    )}
                  </Flex>
                )}
                <PaletteEditor
                  palette={palette}
                  onChange={handlePaletteChange}
                  disabled={savingPalette}
                  onEyedropperStart={eyedropperActive ? null : handleEyedropperStart}
                  eyedropperActive={eyedropperActive}
                />
                {eyedropperActive && (
                  <Button
                    size="sm"
                    leftSection={<X size={14} />}
                    onClick={handleEyedropperCancel}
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
                    Отменить пипетку
                  </Button>
                )}
                <Flex gap="8" justify="flex-end" mt="4">
                  <Button
                    size="sm"
                    leftSection={<X size={14} />}
                    onClick={handlePaletteCancel}
                    disabled={savingPalette}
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
                    size="sm"
                    leftSection={<Save size={14} />}
                    onClick={handlePaletteSave}
                    disabled={savingPalette}
                  >
                    {savingPalette ? 'Сохранение...' : 'Сохранить'}
                  </Button>
                </Flex>
              </>
            )}
          </Flex>
        </Flex>
      </Flex>

      {/* Модальное окно редактирования референса */}
      <ReferenceEditModal
        opened={!!editingRef}
        onClose={() => setEditingRef(null)}
        reference={editingRef}
        userId={userId}
        refresh={() => {
          // Перезагружаем текущий референс для обновления данных
          window.location.reload();
        }}
      />

      {/* Модальное окно подтверждения удаления */}
      <DeleteConfirmModal
        opened={!!deletingRef}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </Flex>
  );
}
