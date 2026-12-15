import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useCoreLiveStream } from '@feed-core';
import { WatchersApiClient, WatchersNeuron, WatchersNeuronState } from '@lenta/seasons-neurons';
import { watchersStreamApi } from '../api/watchersStreamApi';
import { CreateWatcherInput, StreamLiveEvent, StreamNewsStatus } from '../types';
import { parseWatchersRoute, pushWatchersRoute } from '../utils/watchersRouter';
import {
  createFeedSetItem,
  findMatchingFeedSet,
  hydrateSavedFeedSetsFromNative,
  loadActiveFeedSetId,
  loadRecentWatchers,
  loadSavedFeedSets,
  normalizeSlugList,
  recordRecentWatchers,
  sameSlugSet,
  SavedFeedSet,
  saveActiveFeedSetId,
  saveSavedFeedSets,
  updateFeedSetItem,
} from '../mobile/feedSets';

const PAGE_SIZE = 30;

export interface UseWatchersStreamOptions {
  embedded?: boolean;
  externalCategory?: string;
  onExternalCategoryChange?: (slug?: string) => void;
}

export function useWatchersStream(options: UseWatchersStreamOptions = {}) {
  const { embedded = false, externalCategory, onExternalCategoryChange } = options;
  const initialRoute = useMemo(() => parseWatchersRoute(), []);

  const neuronRef = useRef<WatchersNeuron | null>(null);
  if (!neuronRef.current) {
    neuronRef.current = new WatchersNeuron({
      apiClient: watchersStreamApi as unknown as WatchersApiClient,
      pageSize: PAGE_SIZE,
      initialFilter: { status: initialRoute.status },
    });
  }
  const neuron = neuronRef.current;

  const [neuronState, setNeuronState] = useState<WatchersNeuronState>(() => neuron.state);
  const [internalCategory, setInternalCategory] = useState<string>(() =>
    externalCategory !== undefined ? externalCategory : initialRoute.category
  );
  const [selectedWatchers, setSelectedWatchersState] = useState<string[]>(() =>
    initialRoute.watchers && initialRoute.watchers.length > 0
      ? initialRoute.watchers
      : initialRoute.watcher
      ? [initialRoute.watcher]
      : []
  );
  const selectedWatcher = selectedWatchers.length === 1 ? selectedWatchers[0] : '';

  const [savedFeedSets, setSavedFeedSets] = useState<SavedFeedSet[]>(() => loadSavedFeedSets());
  const [activeFeedSetId, setActiveFeedSetIdState] = useState<string | null>(() => {
    const savedId = loadActiveFeedSetId();
    if (!savedId) return null;
    return loadSavedFeedSets().some((s) => s.id === savedId) ? savedId : null;
  });
  const [lastSavedSetId, setLastSavedSetId] = useState<string | null>(null);
  const [recentWatchers, setRecentWatchers] = useState<string[]>(() => loadRecentWatchers());
  const [statusFilter, setStatusFilterState] = useState<StreamNewsStatus | 'ALL'>(
    () => initialRoute.status
  );
  const [searchQuery, setSearchQueryState] = useState<string>(() => initialRoute.search);
  const [isManagerRouteOpen, setIsManagerRouteOpen] = useState<boolean>(() => initialRoute.manage);

  const selectedCategory =
    embedded && externalCategory !== undefined ? externalCategory : internalCategory;

  useEffect(() => {
    const sub = neuron.stateObservable.subscribe((next) => {
      setNeuronState(next);
    });
    return () => sub.unsubscribe();
  }, [neuron]);

  useEffect(() => {
    neuron.loadMetadata().catch((err: any) => {
      console.warn('[useWatchersStream] Metadata load warning:', err?.message || err);
    });
  }, [neuron]);

  const setActiveFeedSetId = useCallback((id: string | null) => {
    setActiveFeedSetIdState(id);
    saveActiveFeedSetId(id);
  }, []);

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

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseWatchersRoute();
      if (!embedded) {
        setInternalCategory(parsed.category);
      }
      setSelectedWatchersState(
        parsed.watchers && parsed.watchers.length > 0
          ? parsed.watchers
          : parsed.watcher
          ? [parsed.watcher]
          : []
      );
      setStatusFilterState(parsed.status);
      setSearchQueryState(parsed.search);
      setIsManagerRouteOpen(parsed.manage);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [embedded]);

  const syncRoute = useCallback(
    (
      patch: Partial<{
        category: string;
        watcher: string;
        watchers: string[];
        status: StreamNewsStatus | 'ALL';
        search: string;
        manage: boolean;
      }>,
      replace = false
    ) => {
      const nextWatchers =
        patch.watchers !== undefined
          ? patch.watchers
          : patch.watcher !== undefined
          ? patch.watcher
            ? [patch.watcher]
            : []
          : selectedWatchers;
      pushWatchersRoute(
        {
          category: patch.category ?? selectedCategory,
          watcher: nextWatchers.length === 1 ? nextWatchers[0] : '',
          watchers: nextWatchers,
          status: patch.status ?? statusFilter,
          search: patch.search ?? searchQuery,
          manage: patch.manage ?? isManagerRouteOpen,
        },
        { embedded, replace }
      );
    },
    [selectedCategory, selectedWatchers, statusFilter, searchQuery, isManagerRouteOpen, embedded]
  );

  const setSelectedCategory = useCallback(
    (slug: string) => {
      setActiveFeedSetId(null);
      setSelectedWatchersState([]);
      if (embedded && onExternalCategoryChange) {
        onExternalCategoryChange(slug || undefined);
        syncRoute({ category: slug, watchers: [] });
      } else {
        setInternalCategory(slug);
        syncRoute({ category: slug, watchers: [] });
      }
    },
    [embedded, onExternalCategoryChange, setActiveFeedSetId, syncRoute]
  );

  const setSelectedWatchers = useCallback(
    (
      slugs: string[],
      options?: { presetId?: string | null; keepActivePreset?: boolean }
    ) => {
      const normalized = normalizeSlugList(slugs);
      setSelectedWatchersState(normalized);
      if (normalized.length === 0) {
        setActiveFeedSetId(null);
      } else {
        setRecentWatchers((prev) => recordRecentWatchers(prev, normalized));
        if (options?.presetId !== undefined) {
          setActiveFeedSetId(options.presetId);
        } else if (!options?.keepActivePreset) {
          const matched = findMatchingFeedSet(normalized, savedFeedSets);
          setActiveFeedSetId(matched ? matched.id : null);
        }
        // Clear category when multi-watcher preset is applied across folders
        if (normalized.length > 1 && selectedCategory) {
          if (embedded && onExternalCategoryChange) {
            onExternalCategoryChange(undefined);
          } else {
            setInternalCategory('');
          }
          syncRoute({ category: '', watchers: normalized });
          return;
        }
      }
      syncRoute({ watchers: normalized });
    },
    [
      savedFeedSets,
      selectedCategory,
      embedded,
      onExternalCategoryChange,
      setActiveFeedSetId,
      syncRoute,
    ]
  );

  const setSelectedWatcher = useCallback(
    (slug: string) => {
      const clean = slug.trim();
      if (!clean) {
        setSelectedWatchers([], { presetId: null });
      } else {
        setSelectedWatchers([clean], { keepActivePreset: Boolean(activeFeedSetId) });
      }
    },
    [activeFeedSetId, setSelectedWatchers]
  );

  const clearSelectedWatchers = useCallback(() => {
    setSelectedWatchers([], { presetId: null });
  }, [setSelectedWatchers]);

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
      if (activeFeedSet?.id === preset.id && !isFeedSetDirty) {
        clearSelectedWatchers();
        return;
      }
      setSelectedWatchers(preset.slugs, { presetId: preset.id });
    },
    [savedFeedSets, activeFeedSet, isFeedSetDirty, clearSelectedWatchers, setSelectedWatchers]
  );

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
      setSelectedWatchers(created.slugs, { presetId: created.id });
      return created;
    },
    [setActiveFeedSetId, setSelectedWatchers]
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
        setSelectedWatchers(updated.slugs, { presetId: updated.id });
      }
      return updated;
    },
    [savedFeedSets, selectedWatchers, setActiveFeedSetId, setSelectedWatchers]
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
    },
    [activeFeedSetId, setActiveFeedSetId]
  );

  const revertActiveFeedSet = useCallback(() => {
    if (!activeFeedSet) return;
    setSelectedWatchers(activeFeedSet.slugs, { presetId: activeFeedSet.id });
  }, [activeFeedSet, setSelectedWatchers]);

  const setStatusFilter = useCallback(
    (status: StreamNewsStatus | 'ALL') => {
      setStatusFilterState(status);
      syncRoute({ status });
    },
    [syncRoute]
  );

  const setSearchQuery = useCallback(
    (q: string) => {
      setSearchQueryState(q);
      syncRoute({ search: q }, true);
    },
    [syncRoute]
  );

  const setManagerOpen = useCallback(
    (open: boolean) => {
      setIsManagerRouteOpen(open);
      syncRoute({ manage: open });
    },
    [syncRoute]
  );

  useEffect(() => {
    neuron.loadInitial({
      categories: selectedWatchers.length === 0 && selectedCategory ? [selectedCategory] : undefined,
      watchers: selectedWatchers.length > 0 ? selectedWatchers : undefined,
      status: statusFilter,
      search: searchQuery || undefined,
    });
  }, [neuron, selectedCategory, selectedWatchers, statusFilter, searchQuery]);

  const sseUrl = useMemo(
    () =>
      watchersStreamApi.getSseUrl({
        categories: selectedWatchers.length === 0 && selectedCategory ? [selectedCategory] : undefined,
        watchers: selectedWatchers.length > 0 ? selectedWatchers : undefined,
        replay: 0,
      }),
    [selectedCategory, selectedWatchers]
  );

  const handleSseEvent = useCallback(
    (eventName: string, ev: StreamLiveEvent) => {
      neuron.handleLiveEvent(eventName, ev);
    },
    [neuron]
  );

  const { status: sseStatus } = useCoreLiveStream<StreamLiveEvent>({
    url: sseUrl,
    enabled: true,
    eventNames: ['news_item', 'news_promoted', 'news_dismissed', 'heartbeat'],
    onEvent: handleSseEvent,
  });

  const mutatingIds = useMemo(
    () => new Set(neuronState.mutatingIds),
    [neuronState.mutatingIds]
  );

  const togglingWatcherIds = useMemo(
    () => new Set(neuronState.togglingWatcherIds),
    [neuronState.togglingWatcherIds]
  );

  const triggeringWatcherIds = useMemo(
    () => new Set(neuronState.triggeringWatcherIds),
    [neuronState.triggeringWatcherIds]
  );

  const activeWatchersCount = useMemo(
    () => neuronState.watchers.filter((w) => w.enabled).length,
    [neuronState.watchers]
  );

  return {
    folders: neuronState.folders,
    watchers: neuronState.watchers,
    activeWatchersCount,
    items: neuronState.items,
    total: neuronState.total,
    counts: neuronState.counts,
    selectedCategory,
    setSelectedCategory,
    selectedWatcher,
    setSelectedWatcher,
    selectedWatchers,
    setSelectedWatchers,
    clearSelectedWatchers,
    savedFeedSets,
    activeFeedSet,
    isFeedSetDirty,
    lastSavedSetId,
    recentWatchers,
    selectFeedSet,
    saveFeedSet,
    resaveFeedSet,
    deleteFeedSet,
    revertActiveFeedSet,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    isManagerOpen: isManagerRouteOpen,
    setManagerOpen,
    isLoading: neuronState.isLoading,
    isLoadingMore: neuronState.isLoadingMore,
    hasMore: neuronState.hasMore,
    loadMore: useCallback(() => neuron.loadMore(), [neuron]),
    refresh: useCallback(() => neuron.refresh(), [neuron]),
    error: neuronState.error,
    sseStatus,
    lastHeartbeatAt: neuronState.lastHeartbeatAt,
    pendingLiveCount: neuronState.pendingLiveItems.length,
    applyPendingLive: useCallback(() => neuron.applyPendingLive(), [neuron]),
    dismissPendingLive: useCallback(() => neuron.dismissPendingLive(), [neuron]),
    mutatingIds,
    togglingWatcherIds,
    triggeringWatcherIds,
    isBulkWatchersMutating: neuronState.isBulkWatchersMutating,
    promoteItem: useCallback((id: string) => neuron.promote(id), [neuron]),
    batchPromote: useCallback((ids: string[]) => neuron.batchPromote(ids), [neuron]),
    dismissItem: useCallback((id: string) => neuron.dismiss(id), [neuron]),
    batchDismiss: useCallback((ids: string[]) => neuron.batchDismiss(ids), [neuron]),
    triggerAll: useCallback(() => neuron.triggerAll(), [neuron]),
    isTriggeringAll: neuronState.isTriggeringAll,
    toggleWatcher: useCallback(
      (idOrSlug: string, enabled: boolean) => neuron.toggleWatcher(idOrSlug, enabled),
      [neuron]
    ),
    triggerWatcher: useCallback(
      (idOrSlug: string) => neuron.triggerWatcher(idOrSlug),
      [neuron]
    ),
    resumeAllWatchers: useCallback(() => neuron.resumeAllWatchers(), [neuron]),
    pauseAllWatchers: useCallback(() => neuron.pauseAllWatchers(), [neuron]),
    validateFeed: useCallback(
      (url: string, protocol: 'rss' | 'atom' | 'json' = 'rss') =>
        neuron.validateFeed(url, protocol),
      [neuron]
    ),
    createWatcher: useCallback(
      (input: CreateWatcherInput) => neuron.createWatcher(input),
      [neuron]
    ),
    updateWatcher: useCallback(
      (idOrSlug: string, patch: Record<string, any>) => neuron.updateWatcher(idOrSlug, patch),
      [neuron]
    ),
  };
}
