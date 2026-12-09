import { useState, useEffect, useCallback, useRef } from 'react';
import SectionService from '../services/sectionService';

/**
 * useSections — хук загрузки разделов выбранного проекта.
 *
 * Параметры:
 * - selectedProjectId: string | null  (из useParams)
 * - userId: string | null             (из useAuth)
 *
 * Состояния:
 * - !selectedProjectId || !userId → sections=[], loading=false, error=null
 * - loading=true                  → Loader
 * - loading=false, error=null, sections=[] → «Нет разделов»
 * - loading=false, error=null, sections=[...] → Список разделов
 * - loading=false, error=string → Ошибка + «Повторить»
 *
 * Защита от устаревших результатов (stale requests):
 * - Каждый новый запрос инкрементирует requestIdRef.
 * - Результат обновляет state только если requestId всё ещё актуален.
 * - Сброс (null projectId, null userId, unmount) инвалидирует все запросы.
 *
 * ARCHITECTURE.md §11
 */

export default function useSections(selectedProjectId, userId) {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Счётчик для защиты от устаревших результатов
  const requestIdRef = useRef(0);

  const load = useCallback(
    async (projectId) => {
      // Если projectId или userId отсутствуют — сбрасываем состояние
      if (!projectId || !userId) {
        requestIdRef.current += 1; // инвалидируем предыдущие запросы
        setSections([]);
        setLoading(false);
        setError(null);
        return;
      }

      // Инкрементируем счётчик — предыдущие запросы станут неактуальными
      const thisRequestId = ++requestIdRef.current;

      setLoading(true);
      setError(null);

      try {
        const data = await SectionService.getAllByProject(projectId, userId);

        // Проверяем, что запрос всё ещё актуален
        if (requestIdRef.current !== thisRequestId) {
          return; // stale — игнорируем
        }

        setSections(data || []);
      } catch (e) {
        if (requestIdRef.current !== thisRequestId) {
          return; // stale — игнорируем ошибку
        }
        setError('Ошибка загрузки разделов');
        setSections([]);
      } finally {
        if (requestIdRef.current !== thisRequestId) {
          return; // stale — не сбрасываем loading
        }
        setLoading(false);
      }
    },
    [userId],
  );

  // Загрузка при изменении selectedProjectId или userId
  useEffect(() => {
    load(selectedProjectId);
  }, [selectedProjectId, load]);

  // Cleanup при размонтировании — инвалидируем все запросы
  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  return { sections, loading, error, refresh: () => load(selectedProjectId) };
}
