import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  CheckSquare,
  ChevronDown,
  EyeOff,
  Loader2,
  Newspaper,
  Radio,
  Send,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  dismissKeyboard,
  isCapacitorNative,
  notifyHaptic,
  registerBackHandler,
  syncStatusBar,
  tapHaptic,
} from '@lemon/mobile-shell';
import { StreamNewsStatus, WatcherFolder, WatcherState, WatcherStreamItem } from '../types';
import { useMobileWatchers } from './hooks/useMobileWatchers';
import { autoSelectReachableWatchersMode, loadCustomUrls, loadNetworkMode } from './networkEnv';
import { MobileTopBar } from './components/MobileTopBar';
import { MobileNewsCard } from './components/MobileNewsCard';
import { MobileDetailSheet } from './components/MobileDetailSheet';
import { MobileNetworkSheet } from './components/MobileNetworkSheet';
import { MobileFeedsSheet } from './components/MobileFeedsSheet';
import { MobileSourcesTab } from './components/MobileSourcesTab';
import { WatchersPresetsBar } from '../components/WatchersPresetsBar';

const THEME_STORAGE_KEY = 'lemon_watchers_theme';

const STATUS_TABS: Array<{ id: StreamNewsStatus | 'ALL'; label: string }> = [
  { id: 'NEW', label: 'Новые' },
  { id: 'PROMOTED', label: 'В шине' },
  { id: 'DISMISSED', label: 'Скрытые' },
  { id: 'ALL', label: 'Все' },
];

export const MobileWatchersApp: React.FC = () => {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // ignore
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      try {
        localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      } catch {
        // ignore
      }
      void syncStatusBar({ theme: 'dark', backgroundColor: '#0e1621' });
    } else {
      root.classList.remove('dark');
      try {
        localStorage.setItem(THEME_STORAGE_KEY, 'light');
      } catch {
        // ignore
      }
      void syncStatusBar({ theme: 'light', backgroundColor: '#f4f6f9' });
    }
  }, [isDarkMode]);

  const [activeTab, setActiveTab] = useState<'feed' | 'sources'>('feed');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isBatchBusy, setIsBatchBusy] = useState(false);
  const [detailItem, setDetailItem] = useState<WatcherStreamItem | null>(null);
  const [networkSheetOpen, setNetworkSheetOpen] = useState(false);
  const [feedsSheetMode, setFeedsSheetMode] = useState<'browse' | 'save' | null>(null);
  const feedsSheetOpen = feedsSheetMode !== null;

  const w = useMobileWatchers();

  // On native start, auto-select reachable LAN vs Tailscale endpoint using @lemon/mobile-shell
  useEffect(() => {
    if (!isCapacitorNative()) return;
    const initialMode = loadNetworkMode();
    const customUrls = loadCustomUrls();
    void autoSelectReachableWatchersMode(initialMode, customUrls).then((res) => {
      if (res.mode !== initialMode && res.probe.ok) {
        w.setNetworkMode(res.mode);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Native Android hardware back button handling via @lemon/mobile-shell
  useEffect(() => {
    return registerBackHandler(() => {
      if (detailItem) {
        setDetailItem(null);
        return true;
      }
      if (networkSheetOpen) {
        setNetworkSheetOpen(false);
        return true;
      }
      if (feedsSheetOpen) {
        setFeedsSheetMode(null);
        return true;
      }
      if (selectMode) {
        setSelectMode(false);
        setSelectedIds(new Set());
        return true;
      }
      if (searchOpen) {
        setSearchOpen(false);
        void dismissKeyboard();
        return true;
      }
      if (activeTab !== 'feed') {
        setActiveTab('feed');
        return true;
      }
      return false;
    }, 50);
  }, [detailItem, networkSheetOpen, feedsSheetOpen, selectMode, searchOpen, activeTab]);

  const folderMap = useMemo(() => {
    const map = new Map<string, WatcherFolder>();
    for (const f of w.folders) map.set(f.slug, f);
    return map;
  }, [w.folders]);

  const watcherMap = useMemo(() => {
    const map = new Map<string, WatcherState>();
    for (const item of w.watchers) map.set(item.slug, item);
    return map;
  }, [w.watchers]);

  const activeFeedsLabel = useMemo(() => {
    if (w.selectedWatchers.length === 0) return null;
    if (w.activeFeedSet) {
      return `${w.activeFeedSet.name} (${w.selectedWatchers.length})`;
    }
    if (w.selectedWatchers.length === 1) {
      return watcherMap.get(w.selectedWatchers[0])?.title || w.selectedWatchers[0];
    }
    return `Фиды (${w.selectedWatchers.length})`;
  }, [w.selectedWatchers, w.activeFeedSet, watcherMap]);

  const toggleSelectId = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, []);

  const handleBatchPromote = useCallback(async () => {
    if (isBatchBusy || selectedIds.size === 0) return;
    void tapHaptic('medium');
    setIsBatchBusy(true);
    try {
      await w.batchPromote(Array.from(selectedIds));
      void notifyHaptic('success');
      exitSelectMode();
    } finally {
      setIsBatchBusy(false);
    }
  }, [isBatchBusy, selectedIds, w, exitSelectMode]);

  const handleBatchDismiss = useCallback(async () => {
    if (isBatchBusy || selectedIds.size === 0) return;
    void tapHaptic('light');
    setIsBatchBusy(true);
    try {
      await w.batchDismiss(Array.from(selectedIds));
      exitSelectMode();
    } finally {
      setIsBatchBusy(false);
    }
  }, [isBatchBusy, selectedIds, w, exitSelectMode]);

  const getTabCount = (id: StreamNewsStatus | 'ALL'): number => {
    switch (id) {
      case 'NEW':
        return w.counts.newCount;
      case 'PROMOTED':
        return w.counts.promotedCount;
      case 'DISMISSED':
        return w.counts.dismissedCount;
      case 'ALL':
        return w.counts.totalCount;
      default:
        return 0;
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] dark:bg-[#0e1621] text-slate-900 dark:text-[#e2e2e2] flex flex-col">
      <MobileTopBar
        networkMode={w.networkMode}
        onSelectNetworkMode={(mode) => {
          exitSelectMode();
          w.setNetworkMode(mode);
        }}
        onOpenNetworkSettings={() => setNetworkSheetOpen(true)}
        sseState={w.sseState}
        latencyMs={w.latencyMs}
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode((prev) => !prev)}
        isLoading={w.isLoading}
        onRefresh={() => void w.refreshAll()}
        activeTab={activeTab}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
        searchValue={w.searchInput}
        onSearchChange={w.setSearchInput}
      />

      <main className="flex-1 w-full max-w-2xl mx-auto px-3 pt-3 pb-24 space-y-3">
        {activeTab === 'feed' ? (
          <>
            {/* Status tabs + multi-select toggle */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  if (selectMode) exitSelectMode();
                  else setSelectMode(true);
                }}
                className={`p-1.5 rounded-xl shrink-0 border transition-colors ${
                  selectMode
                    ? 'bg-[#2481cc] text-white border-[#2481cc]'
                    : 'bg-white dark:bg-[#17212b] text-slate-500 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08]'
                }`}
                aria-label="Выбрать несколько новостей"
                title="Массовый выбор"
              >
                <CheckSquare className="w-4 h-4" />
              </button>
              {STATUS_TABS.map((tab) => {
                const active = w.statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      exitSelectMode();
                      w.setStatusFilter(tab.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                      active
                        ? 'bg-[#2481cc] text-white shadow-xs'
                        : 'bg-white dark:bg-[#17212b] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.08]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                        active ? 'bg-white/20 text-white' : 'bg-black/5 dark:bg-white/10'
                      }`}
                    >
                      {getTabCount(tab.id)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Saved Channel Presets Strip (1-tap switching & re-save on main screen) */}
            {w.watchers.length > 0 && (
              <WatchersPresetsBar
                presets={w.savedFeedSets}
                activePreset={w.activeFeedSet}
                selectedWatchers={w.selectedWatchers}
                isPresetDirty={w.isFeedSetDirty}
                lastSavedSetId={w.lastSavedSetId}
                onSelectPreset={(id) => {
                  exitSelectMode();
                  w.selectFeedSet(id);
                }}
                onResaveActivePreset={() => {
                  if (w.activeFeedSet) {
                    w.resaveFeedSet(w.activeFeedSet.id, w.selectedWatchers);
                  }
                }}
                onRevertActivePreset={w.revertActiveFeedSet}
                onClearWatchers={w.clearSelectedWatchers}
                onOpenPresetsSheet={(mode = 'browse') => setFeedsSheetMode(mode)}
              />
            )}

            {/* Feed picker pill + Category chips */}
            {(w.folders.length > 0 || w.watchers.length > 0) && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {/* Multi-feed picker pill */}
                {w.selectedWatchers.length > 0 ? (
                  <div className="inline-flex items-center rounded-full bg-[#2481cc] text-white text-xs font-semibold shrink-0 shadow-xs">
                    <button
                      type="button"
                      onClick={() => setFeedsSheetMode('browse')}
                      className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1.5"
                    >
                      {w.activeFeedSet ? (
                        <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
                      ) : (
                        <Radio className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="max-w-[155px] truncate">{activeFeedsLabel}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={w.clearSelectedWatchers}
                      className="pr-2.5 pl-1 py-1.5 border-l border-white/20"
                      aria-label="Сбросить фильтр фидов"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFeedsSheetMode('browse')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors bg-[#2481cc]/12 text-[#2481cc] dark:text-[#64b5f6] border border-[#2481cc]/30"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Фиды</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => w.setSelectedCategory('')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                    w.selectedCategory === '' && w.selectedWatchers.length === 0
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-[#17212b] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.08]'
                  }`}
                >
                  Все темы
                </button>
                {w.folders.map((folder) => {
                  const active =
                    w.selectedWatchers.length === 0 && w.selectedCategory === folder.slug;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => w.setSelectedCategory(folder.slug)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-colors ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-[#17212b] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.08]'
                      }`}
                    >
                      <span>{folder.icon}</span>
                      <span>{folder.title}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Live SSE pending banner */}
            {w.pendingLiveCount > 0 && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#2481cc] text-white text-xs font-semibold shadow-md animate-fade-in">
                <button
                  type="button"
                  onClick={w.applyPendingLive}
                  className="flex items-center gap-2 flex-1 text-left"
                >
                  <ArrowUpCircle className="w-4 h-4 shrink-0" />
                  <span>Новых в потоке: +{w.pendingLiveCount} · Показать</span>
                </button>
                <button
                  type="button"
                  onClick={w.dismissPendingLive}
                  className="p-1 rounded-lg bg-white/15"
                  aria-label="Скрыть уведомление"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Error banner with quick network switch hint */}
            {w.error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs space-y-2.5">
                <div className="leading-relaxed break-words">{w.error}</div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void w.refreshAll()}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-semibold"
                  >
                    Повторить
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      w.setNetworkMode(w.networkMode === 'lan' ? 'tailscale' : 'lan')
                    }
                    className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 text-slate-800 dark:text-white font-semibold"
                  >
                    Переключить на {w.networkMode === 'lan' ? 'Tailscale' : 'LAN'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNetworkSheetOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl border border-rose-500/30 font-medium"
                  >
                    Сеть
                  </button>
                </div>
              </div>
            )}

            {/* Feed list */}
            {w.isLoading && w.items.length === 0 ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#2481cc]" />
                <span className="text-xs font-mono">
                  Подключение ({w.networkMode === 'lan' ? 'LAN' : 'Tailscale'})...
                </span>
              </div>
            ) : w.items.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Radio className="w-8 h-8 mx-auto text-slate-400" />
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Новостей пока нет
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Попробуйте сменить фильтр или запустить опрос источников.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {w.items.map((item) => (
                  <MobileNewsCard
                    key={item.id}
                    item={item}
                    folder={folderMap.get(item.category)}
                    busy={w.mutatingIds.has(item.id)}
                    selectMode={selectMode}
                    selected={selectedIds.has(item.id)}
                    onToggleSelect={toggleSelectId}
                    onOpenDetail={setDetailItem}
                    onSelectWatcher={(slug, title) => {
                      exitSelectMode();
                      w.selectSingleWatcher(slug, title);
                    }}
                    onPromote={(id) => void w.promoteItem(id)}
                    onDismiss={(id) => void w.dismissItem(id)}
                  />
                ))}

                {w.hasMore && (
                  <button
                    type="button"
                    disabled={w.isLoadingMore}
                    onClick={() => void w.loadMore()}
                    className="w-full py-3 rounded-2xl bg-white dark:bg-[#17212b] border border-slate-200/80 dark:border-white/[0.08] text-xs font-semibold text-[#2481cc] dark:text-[#64b5f6] flex items-center justify-center gap-2 active:opacity-80 disabled:opacity-50"
                  >
                    {w.isLoadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      Загрузить ещё ({w.items.length} из {w.total})
                    </span>
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <MobileSourcesTab
            folders={w.folders}
            watchers={w.watchers}
            activeWatchersCount={w.activeWatchersCount}
            togglingWatcherIds={w.togglingWatcherIds}
            triggeringWatcherIds={w.triggeringWatcherIds}
            isTriggeringAll={w.isTriggeringAll}
            isBulkMutating={w.isBulkWatchersMutating}
            onToggleWatcher={w.toggleWatcher}
            onTriggerWatcher={w.triggerWatcher}
            onTriggerAll={w.triggerAll}
            onResumeAll={w.resumeAllWatchers}
            onPauseAll={w.pauseAllWatchers}
            onValidateFeed={w.validateFeed}
            onCreateWatcher={w.createWatcher}
            onOpenWatcherFeed={(slug, title) => {
              w.selectSingleWatcher(slug, title);
              setActiveTab('feed');
            }}
          />
        )}
      </main>

      {/* Batch action bar */}
      {selectMode && selectedIds.size > 0 && (
        <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 max-w-lg mx-auto rounded-2xl bg-slate-900 dark:bg-[#1f2c3a] text-white border border-white/10 shadow-2xl px-3 py-2.5 flex items-center justify-between gap-2 animate-fade-in">
          <span className="text-xs font-mono font-semibold pl-1">
            Выбрано: {selectedIds.size}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBatchBusy}
              onClick={handleBatchDismiss}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-semibold disabled:opacity-50"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Скрыть</span>
            </button>
            <button
              type="button"
              disabled={isBatchBusy}
              onClick={handleBatchPromote}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-xs font-semibold disabled:opacity-50"
            >
              {isBatchBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>В шину</span>
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {w.toast && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-full text-xs font-semibold shadow-lg whitespace-nowrap animate-fade-in bg-slate-900/95 dark:bg-white text-white dark:text-slate-900">
          {w.toast.text}
        </div>
      )}

      {/* Bottom Navigation */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#17212b]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
        aria-label="Основная навигация"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              activeTab === 'feed'
                ? 'text-[#2481cc] dark:text-[#64b5f6]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Newspaper className="w-5 h-5" />
            <div className="inline-flex items-center gap-1">
              <span>Лента</span>
              {w.counts.newCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6] text-[10px] font-mono">
                  {w.counts.newCount > 999 ? '999+' : w.counts.newCount}
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              exitSelectMode();
              setActiveTab('sources');
            }}
            className={`py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              activeTab === 'sources'
                ? 'text-[#2481cc] dark:text-[#64b5f6]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <SlidersHorizontal className="w-5 h-5" />
            <div className="inline-flex items-center gap-1">
              <span>Источники</span>
              {w.watchers.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">
                  {w.activeWatchersCount}/{w.watchers.length}
                </span>
              )}
            </div>
          </button>
        </div>
      </nav>

      {/* Modals / Sheets */}
      <MobileDetailSheet
        item={detailItem}
        folder={detailItem ? folderMap.get(detailItem.category) : undefined}
        busy={detailItem ? w.mutatingIds.has(detailItem.id) : false}
        onClose={() => setDetailItem(null)}
        onPromote={w.promoteItem}
        onDismiss={w.dismissItem}
        onSelectTag={(tag) => {
          setSearchOpen(true);
          w.setSearchInput(tag);
        }}
      />

      <MobileNetworkSheet
        isOpen={networkSheetOpen}
        onClose={() => setNetworkSheetOpen(false)}
        networkMode={w.networkMode}
        onSelectNetworkMode={(mode) => {
          w.setNetworkMode(mode);
        }}
        customUrls={w.customUrls}
        onUpdateCustomUrl={w.updateCustomUrl}
      />

      <MobileFeedsSheet
        isOpen={feedsSheetOpen}
        initialMode={feedsSheetMode || 'browse'}
        onClose={() => setFeedsSheetMode(null)}
        folders={w.folders}
        watchers={w.watchers}
        initialCategory={w.selectedCategory}
        selectedWatchers={w.selectedWatchers}
        savedFeedSets={w.savedFeedSets}
        activeFeedSet={w.activeFeedSet}
        recentWatchers={w.recentWatchers}
        onApplyWatchers={(slugs, toastLabel, options) => {
          exitSelectMode();
          w.setSelectedWatchers(slugs, toastLabel, options);
        }}
        onSaveFeedSet={w.saveFeedSet}
        onResaveFeedSet={(id, slugs, patch) => w.resaveFeedSet(id, slugs, patch)}
        onDeleteFeedSet={w.deleteFeedSet}
      />
    </div>
  );
};
