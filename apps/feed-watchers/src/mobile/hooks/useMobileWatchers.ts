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
import { notifyHaptic, tapHaptic } from '@lemon/mobile-shell';
import {
  createFeedSetItem,
  findMatchingFeedSet,
  hydrateSavedFeedSetsFromNative,
  loadActiveFeedSetId,
  loadRecentWatchers,
  loadSavedFeedSets,
  loadSelectedWatchers,
  normalizeSlugList,
  recordRecentWatchers,
  sameSlugSet,
  SavedFeedSet,
  saveActiveFeedSetId,
  saveSavedFeedSets,
  saveSelectedWatchers,
  updateFeedSetItem,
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
  const [activeFeedSetId, setActiveFeedSetIdState] = useState<string | null>(() => {
    const savedId = loadActiveFeedSetId();
    if (!savedId) return null;
    return loadSavedFeedSets().some((s) => s.id === savedId) ? savedId : null;
  });
  const [lastSavedSetId, setLastSavedSetId] = useState<string | null>(null);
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

  const setActiveFeedSetId = useCallback((id: string | null) => {
    setActiveFeedSetIdState(id);
    saveActiveFeedSetId(id);
  }, []);

  // Hydrate presets from Capacitor Preferences on native Android when localStorage is empty
  useEffect(() => {
    if (savedFeedSets.length > 0) return;
    let cancelled = false;
    void hydrateSavedFeedSetsFromNative().then((nativeSets) => {
      if (!cancelled && nativeSets && nativeSets.length > 0) {
        setSavedFeedSets(nativeSets);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!lastSavedSetId) return;
    const timer = window.setTimeout(() => setLastSavedSetId(null), 2200);
    return () => window.clearTimeout(timer);
  }, [lastSavedSetId]);

  const setSelectedCategory = useCallback(
    (slug: string) => {
      setSelectedCategoryState(slug);
      setActiveFeedSetId(null);
      setSelectedWatchersState((prev) => {
        if (prev.length === 0) return prev;
        saveSelectedWatchers([]);
        return [];
      });
    },
    [setActiveFeedSetId]
  );

  const setSelectedWatchers = useCallback(
    (
      slugs: string[],
      toastLabel?: string,
      options?: { presetId?: string | null; keepActivePreset?: boolean }
    ) => {
      const normalized = normalizeSlugList(slugs);
      saveSelectedWatchers(normalized);
      setSelectedWatchersState(normalized);
      if (normalized.length === 0) {
        setActiveFeedSetId(null);
      } else {
        setSelectedCategoryState('');
        setRecentWatchers((prev) => recordRecentWatchers(prev, normalized));
        if (options?.presetId !== undefined) {
          setActiveFeedSetId(options.presetId);
        } else if (!options?.keepActivePreset) {
          const matched = findMatchingFeedSet(normalized, savedFeedSets);
          setActiveFeedSetId(matched ? matched.id : null);
        }
        if (toastLabel) {
          showToast(toastLabel, 'info');
        }
      }
    },
    [savedFeedSets, setActiveFeedSetId, showToast]
  );

  const selectSingleWatcher = useCallback(
    (slug: string, title?: string) => {
      setSelectedWatchers([slug], title ? `Фид: ${title}` : undefined, {
        keepActivePreset: Boolean(activeFeedSetId),
      });
    },
    [activeFeedSetId, setSelectedWatchers]
  );

  const clearSelectedWatchers = useCallback(() => {
    saveSelectedWatchers([]);
    setSelectedWatchersState([]);
    setActiveFeedSetId(null);
  }, [setActiveFeedSetId]);

  const saveFeedSet = useCallback(
    (name: string, slugs: string[], emoji?: string) => {
      const created = createFeedSetItem({ name, emoji, slugs });
      if (!created) return null;
      setSavedFeedSets((prev) => {
        const next = [created, ...prev.filter((s) => s.name.toLowerCase() !== created.name.toLowerCase())];
        saveSavedFeedSets(next);
        return next;
      });
      setActiveFeedSetId(created.id);
      setLastSavedSetId(created.id);
      void notifyHaptic('success');
      showToast(`Папка «${created.name}» сохранена`, 'success');
      return created;
    },
    [setActiveFeedSetId, showToast]
  );

  const resaveFeedSet = useCallback(
    (id: string, slugs?: string[], patch?: { name?: string; emoji?: string }) => {
      const target = savedFeedSets.find((s) => s.id === id);
      if (!target) return null;
      const nextSlugs = normalizeSlugList(slugs ?? selectedWatchers);
      if (nextSlugs.length === 0) return null;
      const updated = updateFeedSetItem(target, { ...patch, slugs: nextSlugs });
      setSavedFeedSets((prev) => {
        const next = prev.map((s) => (s.id === id ? updated : s));
        saveSavedFeedSets(next);
        return next;
      });
      setActiveFeedSetId(updated.id);
      setLastSavedSetId(updated.id);
      if (slugs !== undefined) {
        saveSelectedWatchers(updated.slugs);
        setSelectedWatchersState(updated.slugs);
        setSelectedCategoryState('');
      }
      void notifyHaptic('success');
      showToast(`Папка «${updated.name}» обновлена (${updated.slugs.length})`, 'success');
      return updated;
    },
    [savedFeedSets, selectedWatchers, setActiveFeedSetId, showToast]
  );

  const deleteFeedSet = useCallback(
    (id: string) => {
      setSavedFeedSets((prev) => {
        const next = prev.filter((s) => s.id !== id);
        saveSavedFeedSets(next);
        return next;
      });
      if (activeFeedSetId === id) {
        setActiveFeedSetId(null);
      }
      void tapHaptic();
      showToast('Папка-пресет удалена', 'info');
    },
    [activeFeedSetId, setActiveFeedSetId, showToast]
  );

  const activeFeedSet = useMemo(() => {
    if (activeFeedSetId) {
      const anchored = savedFeedSets.find((s) => s.id === activeFeedSetId);
      if (anchored) return anchored;
    }
    return findMatchingFeedSet(selectedWatchers, savedFeedSets) || null;
  }, [activeFeedSetId, selectedWatchers, savedFeedSets]);

  const isFeedSetDirty = useMemo(() => {
    if (!activeFeedSet || selectedWatchers.length === 0) return false;
    return !sameSlugSet(selectedWatchers, activeFeedSet.slugs);
  }, [activeFeedSet, selectedWatchers]);

  const selectFeedSet = useCallback(
    (id: string) => {
      const preset = savedFeedSets.find((s) => s.id === id);
      if (!preset) return;
      void tapHaptic();
      if (activeFeedSet?.id === preset.id && !isFeedSetDirty) {
        clearSelectedWatchers();
        showToast('Показаны все фиды', 'info');
        return;
      }
      setSelectedWatchers(preset.slugs, `Пресет «${preset.name}» (${preset.slugs.length})`, {
        presetId: preset.id,
      });
    },
    [savedFeedSets, activeFeedSet, isFeedSetDirty, clearSelectedWatchers, setSelectedWatchers, showToast]
  );

  const revertActiveFeedSet = useCallback(() => {
    if (!activeFeedSet) return;
    void tapHaptic();
    setSelectedWatchers(activeFeedSet.slugs, `Возвращён пресет «${activeFeedSet.name}»`, {
      presetId: activeFeedSet.id,
    });
  }, [activeFeedSet, setSelectedWatchers]);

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
    isFeedSetDirty,
    lastSavedSetId,
    selectFeedSet,
    saveFeedSet,
    resaveFeedSet,
    revertActiveFeedSet,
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
