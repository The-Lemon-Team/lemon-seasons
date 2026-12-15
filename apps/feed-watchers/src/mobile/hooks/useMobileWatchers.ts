import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CreateWatcherInput,
  StreamCounts,
  StreamLiveEvent,
  StreamNewsStatus,
  ValidateWatcherFeedResult,
  WatcherFolder,
  WatcherPingRecord,
  WatcherState,
  WatcherStreamItem,
} from '../../types';
import {
  createWatchersApiClient,
  CustomUrlsMap,
  loadCustomUrls,
  loadNetworkMode,
  NETWORK_PRESETS,
  NetworkMode,
  resolveApiBaseUrl,
  saveCustomUrls,
  saveNetworkMode,
} from '../networkEnv';
import {
  findMatchingFeedSet,
  loadRecentWatchers,
  loadSavedFeedSets,
  loadSelectedWatchers,
  normalizeSlugList,
  recordRecentWatchers,
  SavedFeedSet,
  saveSavedFeedSets,
  saveSelectedWatchers,
} from '../feedSets';

const PAGE_SIZE = 25;

const EMPTY_COUNTS: StreamCounts = {
  newCount: 0,
  promotedCount: 0,
  dismissedCount: 0,
  totalCount: 0,
};

export type SseConnectionState = 'connecting' | 'connected' | 'offline';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'info' | 'success' | 'error';
}

export function useMobileWatchers() {
  const [networkMode, setNetworkModeState] = useState<NetworkMode>(() => loadNetworkMode());
  const [customUrls, setCustomUrlsState] = useState<CustomUrlsMap>(() => loadCustomUrls());

  const apiBaseUrl = useMemo(
    () => resolveApiBaseUrl(networkMode, customUrls),
    [networkMode, customUrls]
  );

  const client = useMemo(() => createWatchersApiClient(apiBaseUrl), [apiBaseUrl]);

  const [folders, setFolders] = useState<WatcherFolder[]>([]);
  const [watchers, setWatchers] = useState<WatcherState[]>([]);
  const [items, setItems] = useState<WatcherStreamItem[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<StreamCounts>(EMPTY_COUNTS);

  const [statusFilter, setStatusFilter] = useState<StreamNewsStatus | 'ALL'>('NEW');
  const [selectedCategory, setSelectedCategoryState] = useState<string>('');
  const [selectedWatchers, setSelectedWatchersState] = useState<string[]>(() =>
    loadSelectedWatchers()
  );
  const [savedFeedSets, setSavedFeedSets] = useState<SavedFeedSet[]>(() => loadSavedFeedSets());
  const [recentWatchers, setRecentWatchers] = useState<string[]>(() => loadRecentWatchers());
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const [sseState, setSseState] = useState<SseConnectionState>('connecting');
  const [lastHeartbeatAt, setLastHeartbeatAt] = useState<string | null>(null);
  const [pendingLiveItems, setPendingLiveItems] = useState<WatcherStreamItem[]>([]);

  const [mutatingIds, setMutatingIds] = useState<Set<string>>(() => new Set());
  const [togglingWatcherIds, setTogglingWatcherIds] = useState<Set<string>>(() => new Set());
  const [triggeringWatcherIds, setTriggeringWatcherIds] = useState<Set<string>>(() => new Set());
  const [isTriggeringAll, setIsTriggeringAll] = useState(false);
  const [isBulkWatchersMutating, setIsBulkWatchersMutating] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const setNetworkMode = useCallback(
    (mode: NetworkMode) => {
      if (mode === networkMode) return;
      saveNetworkMode(mode);
      setNetworkModeState(mode);
      setPendingLiveItems([]);
      setError(null);
      setLatencyMs(null);
      showToast(`Сеть: ${NETWORK_PRESETS[mode].shortLabel}`, 'info');
    },
    [networkMode, showToast]
  );

  const updateCustomUrl = useCallback(
    (mode: NetworkMode, url: string) => {
      const next: CustomUrlsMap = { ...customUrls };
      const cleaned = url.trim().replace(/\/+$/, '');
      if (!cleaned || cleaned === NETWORK_PRESETS[mode].defaultUrl) {
        delete next[mode];
      } else {
        next[mode] = cleaned;
      }
      saveCustomUrls(next);
      setCustomUrlsState(next);
      showToast(`Адрес ${NETWORK_PRESETS[mode].shortLabel} обновлён`, 'success');
    },
    [customUrls, showToast]
  );

  const setSelectedCategory = useCallback((slug: string) => {
    setSelectedCategoryState(slug);
    setSelectedWatchersState((prev) => {
      if (prev.length === 0) return prev;
      saveSelectedWatchers([]);
      return [];
    });
  }, []);

  const setSelectedWatchers = useCallback(
    (slugs: string[], toastLabel?: string) => {
      const normalized = normalizeSlugList(slugs);
      saveSelectedWatchers(normalized);
      setSelectedWatchersState(normalized);
      if (normalized.length > 0) {
        setSelectedCategoryState('');
        setRecentWatchers((prev) => recordRecentWatchers(prev, normalized));
        if (toastLabel) {
          showToast(toastLabel, 'info');
        }
      }
    },
    [showToast]
  );

  const selectSingleWatcher = useCallback(
    (slug: string, title?: string) => {
      setSelectedWatchers([slug], title ? `Фид: ${title}` : undefined);
    },
    [setSelectedWatchers]
  );

  const clearSelectedWatchers = useCallback(() => {
    saveSelectedWatchers([]);
    setSelectedWatchersState([]);
  }, []);

  const saveFeedSet = useCallback(
    (name: string, slugs: string[]) => {
      const cleanName = name.trim();
      const normalized = normalizeSlugList(slugs);
      if (!cleanName || normalized.length === 0) return null;
      const created: SavedFeedSet = {
        id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        slugs: normalized,
        createdAt: new Date().toISOString(),
      };
      setSavedFeedSets((prev) => {
        const next = [created, ...prev.filter((s) => s.name.toLowerCase() !== cleanName.toLowerCase())];
        saveSavedFeedSets(next);
        return next;
      });
      showToast(`Набор «${cleanName}» сохранён`, 'success');
      return created;
    },
    [showToast]
  );

  const deleteFeedSet = useCallback(
    (id: string) => {
      setSavedFeedSets((prev) => {
        const next = prev.filter((s) => s.id !== id);
        saveSavedFeedSets(next);
        return next;
      });
      showToast('Набор удалён', 'info');
    },
    [showToast]
  );

  const activeFeedSet = useMemo(
    () => findMatchingFeedSet(selectedWatchers, savedFeedSets),
    [selectedWatchers, savedFeedSets]
  );

  const loadMetadata = useCallback(async () => {
    try {
      const [nextFolders, nextWatchers] = await Promise.all([
        client.getFolders(),
        client.getWatchers(),
      ]);
      setFolders(nextFolders);
      setWatchers(nextWatchers);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[MobileWatchers] metadata load failed:', msg);
    }
  }, [client]);

  const loadItems = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    setError(null);
    const startedAt = performance.now();

    try {
      const res = await client.getStreamItems({
        categories: selectedWatchers.length === 0 && selectedCategory ? [selectedCategory] : undefined,
        watchers: selectedWatchers.length > 0 ? selectedWatchers : undefined,
        status: statusFilter,
        search: debouncedSearch || undefined,
        limit: PAGE_SIZE,
        offset: 0,
      });
      if (seq !== requestSeqRef.current) return;
      setLatencyMs(Math.round(performance.now() - startedAt));
      setItems(res.items);
      setTotal(res.total);
      if (res.counts) setCounts(res.counts);
      setPendingLiveItems([]);
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current) return;
      setLatencyMs(null);
      const msg = err instanceof Error ? err.message : 'Нет связи с сервером';
      setError(`Не удалось подключиться (${NETWORK_PRESETS[networkMode].shortLabel} · ${apiBaseUrl}): ${msg}`);
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [client, selectedCategory, selectedWatchers, statusFilter, debouncedSearch, networkMode, apiBaseUrl]);

  const loadMore = useCallback(async () => {
    if (isLoading || isLoadingMore || items.length >= total) return;
    setIsLoadingMore(true);
    try {
      const res = await client.getStreamItems({
        categories: selectedWatchers.length === 0 && selectedCategory ? [selectedCategory] : undefined,
        watchers: selectedWatchers.length > 0 ? selectedWatchers : undefined,
        status: statusFilter,
        search: debouncedSearch || undefined,
        limit: PAGE_SIZE,
        offset: items.length,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        for (const item of res.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setTotal(res.total);
      if (res.counts) setCounts(res.counts);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка подгрузки';
      showToast(msg, 'error');
    } finally {
      setIsLoadingMore(false);
    }
  }, [client, isLoading, isLoadingMore, items.length, total, selectedCategory, selectedWatchers, statusFilter, debouncedSearch, showToast]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadMetadata(), loadItems()]);
  }, [loadMetadata, loadItems]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  // Live SSE subscription with reconnect
  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const sseUrl = client.getSseUrl({
      categories: selectedWatchers.length === 0 && selectedCategory ? [selectedCategory] : undefined,
      watchers: selectedWatchers.length > 0 ? selectedWatchers : undefined,
      replay: 0,
    });

    const connect = () => {
      if (closed) return;
      setSseState('connecting');
      try {
        source = new EventSource(sseUrl);
      } catch {
        setSseState('offline');
        return;
      }

      source.onopen = () => {
        if (!closed) setSseState('connected');
      };

      const onEvent = (eventName: string) => (ev: MessageEvent) => {
        if (closed) return;
        try {
          const payload = JSON.parse(ev.data) as StreamLiveEvent;
          if (eventName === 'heartbeat') {
            setSseState('connected');
            setLastHeartbeatAt(payload.timestamp || new Date().toISOString());
            return;
          }
          if (eventName === 'news_item' && payload.item) {
            const incoming = payload.item;
            setPendingLiveItems((prev) =>
              prev.some((x) => x.id === incoming.id) ? prev : [incoming, ...prev]
            );
            setCounts((prev) => ({
              ...prev,
              newCount: prev.newCount + 1,
              totalCount: prev.totalCount + 1,
            }));
            return;
          }
          if ((eventName === 'news_promoted' || eventName === 'news_dismissed') && payload.item) {
            const updated = payload.item;
            setPendingLiveItems((prev) => prev.filter((x) => x.id !== updated.id));
            setItems((prev) =>
              statusFilter === 'NEW'
                ? prev.filter((x) => x.id !== updated.id)
                : prev.map((x) => (x.id === updated.id ? updated : x))
            );
          }
        } catch {
          // ignore malformed SSE payloads
        }
      };

      source.addEventListener('heartbeat', onEvent('heartbeat'));
      source.addEventListener('news_item', onEvent('news_item'));
      source.addEventListener('news_promoted', onEvent('news_promoted'));
      source.addEventListener('news_dismissed', onEvent('news_dismissed'));

      source.onerror = () => {
        if (closed) return;
        setSseState('offline');
        source?.close();
        source = null;
        reconnectTimer = window.setTimeout(connect, 5000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [client, selectedCategory, selectedWatchers, statusFilter]);

  const applyPendingLive = useCallback(() => {
    setItems((prev) => {
      const map = new Map<string, WatcherStreamItem>();
      for (const item of pendingLiveItems) map.set(item.id, item);
      for (const item of prev) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
      return Array.from(map.values());
    });
    setTotal((prev) => prev + pendingLiveItems.length);
    setPendingLiveItems([]);
  }, [pendingLiveItems]);

  const dismissPendingLive = useCallback(() => {
    setPendingLiveItems([]);
  }, []);

  const setMutating = (ids: string[], active: boolean) => {
    setMutatingIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (active) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const promoteItem = useCallback(
    async (id: string) => {
      setMutating([id], true);
      try {
        const res = await client.promoteItem(id);
        setItems((prev) =>
          statusFilter === 'NEW'
            ? prev.filter((x) => x.id !== id)
            : prev.map((x) => (x.id === id ? res.item : x))
        );
        if (statusFilter === 'NEW') {
          setTotal((prev) => Math.max(0, prev - 1));
        }
        setCounts((prev) => ({
          ...prev,
          newCount: Math.max(0, prev.newCount - 1),
          promotedCount: prev.promotedCount + 1,
        }));
        showToast('Отправлено в основную шину', 'success');
        return res;
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Ошибка отправки', 'error');
        return null;
      } finally {
        setMutating([id], false);
      }
    },
    [client, statusFilter, showToast]
  );

  const dismissItem = useCallback(
    async (id: string) => {
      setMutating([id], true);
      try {
        const res = await client.dismissItem(id);
        setItems((prev) =>
          statusFilter === 'NEW'
            ? prev.filter((x) => x.id !== id)
            : prev.map((x) => (x.id === id ? res.item : x))
        );
        if (statusFilter === 'NEW') {
          setTotal((prev) => Math.max(0, prev - 1));
        }
        setCounts((prev) => ({
          ...prev,
          newCount: Math.max(0, prev.newCount - 1),
          dismissedCount: prev.dismissedCount + 1,
        }));
        showToast('Новость скрыта', 'info');
        return res;
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Ошибка скрытия', 'error');
        return null;
      } finally {
        setMutating([id], false);
      }
    },
    [client, statusFilter, showToast]
  );

  const batchPromote = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      setMutating(ids, true);
      try {
        await client.batchPromote(ids);
        showToast(`Отправлено в шину: ${ids.length}`, 'success');
        await loadItems();
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Ошибка массовой отправки', 'error');
      } finally {
        setMutating(ids, false);
      }
    },
    [client, loadItems, showToast]
  );

  const batchDismiss = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      setMutating(ids, true);
      try {
        await client.batchDismiss(ids);
        showToast(`Скрыто новостей: ${ids.length}`, 'info');
        await loadItems();
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Ошибка массового скрытия', 'error');
      } finally {
        setMutating(ids, false);
      }
    },
    [client, loadItems, showToast]
  );

  const toggleWatcher = useCallback(
    async (id: string, enabled: boolean) => {
      setTogglingWatcherIds((prev) => new Set(prev).add(id));
      try {
        const res = await client.setWatcherEnabled(id, enabled);
        setWatchers((prev) =>
          prev.map((w) =>
            w.id === id
              ? { ...w, ...(res.watcher || {}), enabled, status: res.watcher?.status || (enabled ? 'IDLE' : 'PAUSED') }
              : w
          )
        );
        showToast(enabled ? 'Источник включён' : 'Источник на паузе', 'info');
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Ошибка переключения', 'error');
      } finally {
        setTogglingWatcherIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [client, showToast]
  );

  const triggerWatcher = useCallback(
    async (w: WatcherState): Promise<WatcherPingRecord | null> => {
      setTriggeringWatcherIds((prev) => new Set(prev).add(w.id));
      try {
        const ping = await client.triggerWatcher(w.id);
        await loadMetadata();
        if (ping.newItemsCount > 0) {
          await loadItems();
        }
        showToast(
          ping.error
            ? `${w.title}: ошибка`
            : `${w.title}: +${ping.newItemsCount} новых`,
          ping.error ? 'error' : 'success'
        );
        return ping;
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Ошибка опроса', 'error');
        return null;
      } finally {
        setTriggeringWatcherIds((prev) => {
          const next = new Set(prev);
          next.delete(w.id);
          return next;
        });
      }
    },
    [client, loadMetadata, loadItems, showToast]
  );

  const triggerAll = useCallback(async () => {
    setIsTriggeringAll(true);
    try {
      await client.triggerAllWatchers();
      showToast('Запущен опрос всех активных источников', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Ошибка запуска опроса', 'error');
    } finally {
      setIsTriggeringAll(false);
    }
  }, [client, showToast]);

  const resumeAllWatchers = useCallback(async () => {
    setIsBulkWatchersMutating(true);
    try {
      await client.resumeAllWatchers();
      await loadMetadata();
      showToast('Все источники включены', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Ошибка включения', 'error');
    } finally {
      setIsBulkWatchersMutating(false);
    }
  }, [client, loadMetadata, showToast]);

  const pauseAllWatchers = useCallback(async () => {
    setIsBulkWatchersMutating(true);
    try {
      await client.pauseAllWatchers();
      await loadMetadata();
      showToast('Все источники на паузе', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Ошибка паузы', 'error');
    } finally {
      setIsBulkWatchersMutating(false);
    }
  }, [client, loadMetadata, showToast]);

  const validateFeed = useCallback(
    async (url: string, protocol: 'rss' | 'atom' | 'json' = 'rss'): Promise<ValidateWatcherFeedResult> => {
      return client.validateFeed(url, protocol);
    },
    [client]
  );

  const createWatcher = useCallback(
    async (input: CreateWatcherInput) => {
      const res = await client.createWatcher(input);
      await loadMetadata();
      showToast(`Добавлен источник: ${input.title}`, 'success');
      return res;
    },
    [client, loadMetadata, showToast]
  );

  const activeWatchersCount = useMemo(
    () => watchers.filter((w) => w.enabled).length,
    [watchers]
  );

  return {
    networkMode,
    setNetworkMode,
    customUrls,
    updateCustomUrl,
    apiBaseUrl,
    latencyMs,
    sseState,
    lastHeartbeatAt,
    folders,
    watchers,
    activeWatchersCount,
    items,
    total,
    hasMore: items.length < total,
    counts,
    statusFilter,
    setStatusFilter,
    selectedCategory,
    setSelectedCategory,
    selectedWatchers,
    setSelectedWatchers,
    selectSingleWatcher,
    clearSelectedWatchers,
    savedFeedSets,
    activeFeedSet,
    saveFeedSet,
    deleteFeedSet,
    recentWatchers,
    searchInput,
    setSearchInput,
    isLoading,
    isLoadingMore,
    error,
    pendingLiveCount: pendingLiveItems.length,
    applyPendingLive,
    dismissPendingLive,
    mutatingIds,
    togglingWatcherIds,
    triggeringWatcherIds,
    isTriggeringAll,
    isBulkWatchersMutating,
    loadMore,
    refreshAll,
    promoteItem,
    dismissItem,
    batchPromote,
    batchDismiss,
    toggleWatcher,
    triggerWatcher,
    triggerAll,
    resumeAllWatchers,
    pauseAllWatchers,
    validateFeed,
    createWatcher,
    toast,
  };
}
