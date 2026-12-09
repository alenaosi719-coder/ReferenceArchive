import { useState, useEffect, useCallback, useRef } from 'react';
import ReferenceService from '../services/referenceService';
import { createImageURL, revokeImageURL } from '../utils/imageUtils';

/**
 * useSectionPreviews -- хук загрузки превью референсов для карточек разделов.
 *
 * Параметры:
 * - sections: Array | [] -- разделы из useSections
 * - projectId: string | null -- из useParams
 * - userId: string | null -- из useAuth
 * - enabled: boolean -- true на экране обзора разделов, false на экране библиотеки
 *
 * Внутренние состояния:
 * - result = { projectId, userId, sectionsWithPreviews, activeRefEntries, requestCacheKeys, commitRequestId }
 * - loading: boolean
 * - initialized: boolean
 *
 * Refs:
 * - requestIdRef: 0 -- для stale-защиты
 * - imageURLsRef: Map<cacheKey, { url, requestId, refCount }> -- Object URL
 * - refCacheKeysRef: Map<refId, cacheKey> -- mapping после React commit
 * - committedCacheKeysRef: Set<cacheKey> -- committed ключи для DOM
 * - lastProcessedCommitRef: null -- для идемпотентности post-commit эффекта
 * - currentScopeRef: { projectId, userId } -- для отслеживания смены scope
 *
 * ARCHITECTURE.md §11, §8
 */

export default function useSectionPreviews(sections, projectId, userId, enabled) {
  // --- State ---
  const [result, setResult] = useState({
    projectId: null,
    userId: null,
    sectionsWithPreviews: [],
    activeRefEntries: [],
    requestCacheKeys: [],
    commitRequestId: null,
  });

  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // --- Refs ---
  const requestIdRef = useRef(0);
  const imageURLsRef = useRef(new Map());
  const refCacheKeysRef = useRef(new Map());
  const committedCacheKeysRef = useRef(new Set());
  const lastProcessedCommitRef = useRef(null);
  const currentScopeRef = useRef({ projectId: null, userId: null });

  // --- Вспомогательные функции ---

  const clearAllImageURLs = useCallback(() => {
    imageURLsRef.current.forEach((entry) => revokeImageURL(entry.url));
    imageURLsRef.current.clear();
  }, []);

  const ensureImageURL = useCallback(
    (ref, loadUrls, loadEntries, commitRequestId) => {
      if (!ref?.imageBlob) return null;
      const cacheKey = `${ref.id}_${ref.updatedAt || ref.createdAt || ''}`;
      const existing = imageURLsRef.current.get(cacheKey);

      if (existing) {
        // Существующий URL: увеличиваем счётчик владельцев
        existing.refCount += 1;
        existing.requestOwners.add(commitRequestId);
        loadUrls.add({ url: existing.url, cacheKey });
        loadEntries.push({ refId: ref.id, cacheKey });
        return existing.url;
      }

      // Новый URL
      const url = createImageURL(ref.imageBlob);
      imageURLsRef.current.set(cacheKey, {
        url,
        requestId: commitRequestId,
        refCount: 1,
        requestOwners: new Set([commitRequestId]),
      });
      loadUrls.add({ url, cacheKey });
      loadEntries.push({ refId: ref.id, cacheKey });
      return url;
    },
    [],
  );

  const releaseStaleUrls = useCallback((urlSet, targetRequestId) => {
    for (const entry of urlSet) {
      const mapEntry = imageURLsRef.current.get(entry.cacheKey);
      if (mapEntry) {
        mapEntry.requestOwners.delete(targetRequestId);
        mapEntry.refCount -= 1;

        if (mapEntry.requestOwners.size === 0 && mapEntry.refCount <= 0 && !mapEntry.committed) {
          imageURLsRef.current.delete(entry.cacheKey);
          revokeImageURL(mapEntry.url);
        }
      }
    }
  }, []);

  // --- Основная функция загрузки ---

  const load = useCallback(async () => {
    const hasParams = !!(enabled && projectId && userId && sections?.length > 0);

    // Ветвь 1: Отключён, нет пользователей, нет секций
    if (!hasParams) {
      requestIdRef.current += 1;
      const resetCommitId = requestIdRef.current;

      setResult({
        projectId,
        userId,
        sectionsWithPreviews: [],
        activeRefEntries: [],
        requestCacheKeys: [],
        commitRequestId: resetCommitId,
      });
      setLoading(false);
      setInitialized(false);
      return;
    }

    // Ветвь 2: Смена проекта или пользователя
    const prevScope = currentScopeRef.current;
    const isSwitch = prevScope.projectId !== projectId || prevScope.userId !== userId;

    if (isSwitch) {
      currentScopeRef.current = { projectId, userId };
      const resetCommitId = ++requestIdRef.current;

      setResult({
        projectId,
        userId,
        sectionsWithPreviews: [],
        activeRefEntries: [],
        requestCacheKeys: [],
        commitRequestId: resetCommitId,
      });
      setInitialized(false);
      // Fall through — продолжаем загрузку с новыми данными
    }

    // Начало загрузки новых данных
    const commitRequestId = ++requestIdRef.current;
    setLoading(true);

    const resultPreviews = [];
    const loadUrls = new Set();
    const loadEntries = [];
    const loadCacheKeys = new Set();

    try {
      // Параллельная загрузка: превью + count для каждой секции
      const results = await Promise.all(
        sections.map(async (section) => {
          // Stale-проверка перед запросом
          if (requestIdRef.current !== commitRequestId) {
            releaseStaleUrls(loadUrls, commitRequestId);
            loadUrls.clear();
            return null;
          }

          try {
            const recentRefs = await ReferenceService.getRecentBySection(section.id, userId, 3);

            // Stale-проверка после запроса
            if (requestIdRef.current !== commitRequestId) {
              releaseStaleUrls(loadUrls, commitRequestId);
              loadUrls.clear();
              return null;
            }

            const previews = recentRefs.map((ref) =>
              ensureImageURL(ref, loadUrls, loadEntries, commitRequestId),
            );

            const count = await ReferenceService.getSectionReferenceCount(section.id, userId);

            return { section, previews, previewError: null, count };
          } catch (sectionError) {
            console.warn('Ошибка загрузки превью:', section.id, sectionError);
            // Count всё равно пытаемся получить
            let count = 0;
            try {
              count = await ReferenceService.getSectionReferenceCount(section.id, userId);
            } catch (countError) {
              console.warn('Ошибка подсчёта референсов:', section.id, countError);
            }
            return { section, previews: [], previewError: 'Не удалось загрузить превью', count };
          }
        }),
      );

      // Финальная stale-проверка
      if (requestIdRef.current !== commitRequestId) {
        releaseStaleUrls(loadUrls, commitRequestId);
        loadUrls.clear();
        return;
      }

      // Filter null (stale)
      const resultPreviews = results.filter(Boolean);

      setResult({
        projectId,
        userId,
        sectionsWithPreviews: resultPreviews,
        activeRefEntries: loadEntries,
        requestCacheKeys: Array.from(loadCacheKeys),
        commitRequestId,
      });
      setLoading(false);
      setInitialized(true);
    } catch (unexpectedError) {
      console.error('Ошибка загрузки превью:', unexpectedError);
      releaseStaleUrls(loadCacheKeys, commitRequestId);
      setLoading(false);
    }
  }, [enabled, projectId, userId, sections, clearAllImageURLs, ensureImageURL, releaseStaleUrls]);

  // --- Эффекты ---

  // Эффект №1: запуск загрузки
  useEffect(() => {
    load();
  }, [load]);

  // Эффект №2: post-commit reconciliation (освобождение URL)
  useEffect(() => {
    const currentCommitId = result.commitRequestId;

    // Идемпотентность
    if (lastProcessedCommitRef.current === currentCommitId) return;
    lastProcessedCommitRef.current = currentCommitId;

    // Разделяем ключи по назначению
    const newCommittedKeys = new Set(
      result.activeRefEntries.map((entry) => entry.cacheKey),
    );
    const requestCacheKeys = new Set(result.requestCacheKeys);

    // 1. Активация committed-владения
    for (const key of newCommittedKeys) {
      const mapEntry = imageURLsRef.current.get(key);
      if (mapEntry) mapEntry.committed = true;
    }

    // 2. Освобождение ВРЕМЕННОГО владения текущего запроса
    for (const key of requestCacheKeys) {
      const mapEntry = imageURLsRef.current.get(key);
      if (mapEntry) {
        mapEntry.requestOwners.delete(currentCommitId);

        if (mapEntry.requestOwners.size === 0 && !mapEntry.committed) {
          imageURLsRef.current.delete(key);
          revokeImageURL(mapEntry.url);
        }
      }
    }

    // 3. Освобождение committed-владения старых ключей
    const oldCacheKeys = committedCacheKeysRef.current;
    for (const key of oldCacheKeys) {
      if (!newCommittedKeys.has(key)) {
        const mapEntry = imageURLsRef.current.get(key);
        if (mapEntry) {
          mapEntry.committed = false;
          if (mapEntry.requestOwners.size === 0) {
            imageURLsRef.current.delete(key);
            revokeImageURL(mapEntry.url);
          }
        }
      }
    }

    // 4. Обновление отслеживаемого состояния
    committedCacheKeysRef.current = newCommittedKeys;
  }, [result]);

  // Эффект №3: cleanup (размонтирование)
  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      for (const [, { url }] of imageURLsRef.current) {
        revokeImageURL(url);
      }
      imageURLsRef.current.clear();
      refCacheKeysRef.current.clear();
      committedCacheKeysRef.current.clear();
    };
  }, []);

  // --- Возвращаемое значение ---

  const hasParams = !!(enabled && projectId && userId && sections?.length > 0);
  const isResultStale =
    result.projectId !== projectId || result.userId !== userId;

  return {
    sectionsWithPreviews: hasParams && !isResultStale
      ? result.sectionsWithPreviews
      : [],
    loading: hasParams && (isResultStale || loading),
    initialized,
    refresh: () => load(),
  };
}
