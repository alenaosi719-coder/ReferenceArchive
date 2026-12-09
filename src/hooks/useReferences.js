import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../app/AuthProvider';
import ReferenceService from '../services/referenceService';
import { createImageURL, revokeImageURL } from '../utils/imageUtils';

/**
 * useReferences — хук загрузки референсов выбранного проекта или раздела.
 *
 * Параметры:
 * - projectId: string | null (из useParams или null)
 * - sectionId: string | null (из useSearchParams или null)
 *
 * userId берётся автоматически из useAuth().
 *
 * Состояния:
 * - !projectId → references=[], loading=false, error=null
 * - loading=true → Loader
 * - loading=false, error=null, references=[] → «Нет референсов»
 * - loading=false, error=null, references=[...] → Список с imageSrc
 * - loading=false, error=string → Ошибка + «Повторить»
 *
 * Защита от устаревших результатов (stale requests):
 * - requestIdRef инкрементируется перед каждым запросом
 * - Stale-проверка выполняется ДО создания object URL
 * - URL кэшируются по reference.id (не по Blob) — Blob из IndexedDB
 *   создаётся новый объект при каждом чтении, reference.id стабилен
 *
 * Очистка object URL:
 * - ensureImageURL(ref) кэширует URL по reference.id в Map.
 * - releaseUnusedURLs(ids) освобождает URL для id, которых нет в ids.
 * - releaseUnusedURLs вызывается в useEffect ПОСЛЕ React commit.
 *   Эффект сверяет кэш с уже применённым состоянием references.
 *   URL не отзываются до тех пор, пока React не отрендерил новый список.
 * - При stale-запросе URL НЕ создаются вообще (return до createImageURL).
 * - При ошибке — setReferences([]), useEffect освободит старые URL.
 * - При null projectId/userId — аналогично.
 * - При размонтировании — clearAllImageURLs() + инвалидация requestIdRef.
 *
 * ARCHITECTURE.md §11, §6.4
 */

export default function useReferences(projectId, sectionId = null) {
  const { userId } = useAuth();
  const [references, setReferences] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Счётчик для защиты от устаревших результатов
  const requestIdRef = useRef(0);

  // Кэш object URL: Map<referenceId, string>
  const imageURLsRef = useRef(new Map());

  // ------------------------------------------------------------------
  // Освобождение всех object URL из кэша
  // ------------------------------------------------------------------

  const clearAllImageURLs = useCallback(() => {
    imageURLsRef.current.forEach((url) => revokeImageURL(url));
    imageURLsRef.current.clear();
  }, []);

  // ------------------------------------------------------------------
  // Создание object URL для референса
  // Кэширует по reference.id: один URL на референс, не дублируется
  // ------------------------------------------------------------------

  const ensureImageURL = useCallback((ref) => {
    if (!ref?.imageBlob) return null;
    const refId = ref.id;
    if (imageURLsRef.current.has(refId)) {
      return imageURLsRef.current.get(refId);
    }
    const url = createImageURL(ref.imageBlob);
    imageURLsRef.current.set(refId, url);
    return url;
  }, []);

  // ------------------------------------------------------------------
  // Освобождение URL для референсов, которых нет в списке id
  // ------------------------------------------------------------------

  const releaseUnusedURLs = useCallback((ids) => {
    const currentIds = imageURLsRef.current;
    for (const [id, url] of currentIds) {
      if (!ids.has(id)) {
        currentIds.delete(id);
        revokeImageURL(url);
      }
    }
  }, []);

  // ------------------------------------------------------------------
  // Очистка старых URL ПОСЛЕ React commit
  // Сверяет кэш с уже применённым состоянием references
  // ------------------------------------------------------------------

  useEffect(() => {
    // Собираем id актуальных референсов
    const activeIds = new Set(references.map((r) => r.id).filter(Boolean));

    // Освобождаем URL для id, которых нет в актуальном списке
    releaseUnusedURLs(activeIds);
  }, [references, releaseUnusedURLs]);

  // ------------------------------------------------------------------
  // Загрузка
  // ------------------------------------------------------------------

  const load = useCallback(
    async (pid, sid) => {
      // Если projectId отсутствует — сбрасываем состояние
      // URL освобождаются через useEffect после React commit (не здесь)
      if (!pid || !userId) {
        requestIdRef.current += 1;
        setReferences([]);
        setLoading(false);
        setError(null);
        return;
      }

      // Инкрементируем счётчик — предыдущие запросы станут неактуальными
      const thisRequestId = ++requestIdRef.current;

      setLoading(true);
      setError(null);

      try {
        let refs = [];

        if (sid) {
          // Загрузка по разделу (приоритет)
          refs = await ReferenceService.getAllBySection(sid, userId);
        } else {
          // Загрузка по проекту
          refs = await ReferenceService.getAllByProject(pid, userId);
        }

        // Stale-проверка ДО создания object URL
        if (requestIdRef.current !== thisRequestId) {
          return;
        }

        // Создаём object URL для каждого изображения
        const refsWithURLs = refs.map((ref) => ({
          ...ref,
          imageSrc: ensureImageURL(ref),
        }));

        // Сортировка: новые сначала (по createdAt), при равенстве — по id
        refsWithURLs.sort((a, b) => {
          const dateCmp = (b.createdAt || '').localeCompare(a.createdAt || '');
          if (dateCmp !== 0) return dateCmp;
          return (b.id || '').localeCompare(a.id || '');
        });

        setReferences(refsWithURLs);
        setLoading(false);
      } catch (e) {
        if (requestIdRef.current !== thisRequestId) {
          return; // stale — игнорируем ошибку
        }

        setError('Ошибка загрузки референсов');
        setReferences([]);
        setLoading(false);
      }
    },
    [userId, clearAllImageURLs, ensureImageURL],
  );

  // Загрузка при изменении projectId, sectionId или userId
  useEffect(() => {
    load(projectId, sectionId);
  }, [projectId, sectionId, load]);

  // ------------------------------------------------------------------
  // Cleanup при размонтировании — освобождаем все URL
  // ------------------------------------------------------------------

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      clearAllImageURLs();
    };
  }, [clearAllImageURLs]);

  // ------------------------------------------------------------------
  // Возврат
  // ------------------------------------------------------------------

  return {
    references,
    loading,
    error,
    refresh: () => load(projectId, sectionId),
  };
}
