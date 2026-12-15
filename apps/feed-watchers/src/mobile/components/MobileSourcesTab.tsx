import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  X,
  Zap,
} from 'lucide-react';
import {
  CreateWatcherInput,
  ValidateWatcherFeedResult,
  WatcherFolder,
  WatcherPingRecord,
  WatcherState,
} from '../../types';
import { formatRelativeTime } from '../utils/formatTime';

export interface MobileSourcesTabProps {
  folders: WatcherFolder[];
  watchers: WatcherState[];
  activeWatchersCount: number;
  togglingWatcherIds: Set<string>;
  triggeringWatcherIds: Set<string>;
  isTriggeringAll: boolean;
  isBulkMutating: boolean;
  onToggleWatcher: (id: string, enabled: boolean) => Promise<void>;
  onTriggerWatcher: (w: WatcherState) => Promise<WatcherPingRecord | null>;
  onTriggerAll: () => Promise<void>;
  onResumeAll: () => Promise<void>;
  onPauseAll: () => Promise<void>;
  onValidateFeed: (url: string, protocol: 'rss' | 'atom' | 'json') => Promise<ValidateWatcherFeedResult>;
  onCreateWatcher: (input: CreateWatcherInput) => Promise<any>;
  onOpenWatcherFeed?: (slug: string, title: string) => void;
}

export const MobileSourcesTab: React.FC<MobileSourcesTabProps> = ({
  folders,
  watchers,
  activeWatchersCount,
  togglingWatcherIds,
  triggeringWatcherIds,
  isTriggeringAll,
  isBulkMutating,
  onToggleWatcher,
  onTriggerWatcher,
  onTriggerAll,
  onResumeAll,
  onPauseAll,
  onValidateFeed,
  onCreateWatcher,
  onOpenWatcherFeed,
}) => {
  const [categoryFilter, setCategoryFilter] = useState('');
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState(() => folders[0]?.slug || 'ai-ru');
  const [newProtocol, setNewProtocol] = useState<'rss' | 'atom' | 'json'>('rss');
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const folderMap = useMemo(() => {
    const map = new Map<string, WatcherFolder>();
    for (const f of folders) map.set(f.slug, f);
    return map;
  }, [folders]);

  const visibleWatchers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return watchers.filter((w) => {
      if (categoryFilter && w.category !== categoryFilter) return false;
      if (q && !w.title.toLowerCase().includes(q) && !w.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [watchers, categoryFilter, query]);

  const handleValidate = async () => {
    if (!newUrl.trim()) return;
    setValidationMsg('Проверка ленты...');
    try {
      const res = await onValidateFeed(newUrl.trim(), newProtocol);
      setValidationMsg(
        res.valid
          ? `OK (HTTP ${res.statusCode ?? 200}, записей: ${res.itemsCount ?? 0})`
          : `Ошибка: ${res.error || 'недоступна'}`
      );
    } catch (err: unknown) {
      setValidationMsg(err instanceof Error ? err.message : 'Ошибка проверки');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim() || isCreating) return;
    setIsCreating(true);
    try {
      const cat = newCategory || folders[0]?.slug || 'ai-ru';
      await onCreateWatcher({
        title: newTitle.trim(),
        url: newUrl.trim(),
        category: cat,
        feedSlug: `spark-${cat}`,
        protocol: newProtocol,
        enabled: true,
      });
      setNewTitle('');
      setNewUrl('');
      setValidationMsg(null);
      setShowAddForm(false);
    } catch (err: unknown) {
      setValidationMsg(err instanceof Error ? err.message : 'Не удалось добавить');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Quick controls */}
      <div className="rounded-2xl bg-white dark:bg-[#17212b] border border-slate-200/80 dark:border-white/[0.08] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Источники ({activeWatchersCount}/{watchers.length})
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Включение, пауза и ручной опрос RSS
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>RSS</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={isTriggeringAll}
            onClick={onTriggerAll}
            className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-xs font-semibold disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${isTriggeringAll ? 'animate-pulse' : ''}`} />
            <span>Опросить</span>
          </button>
          <button
            type="button"
            disabled={isBulkMutating}
            onClick={onResumeAll}
            className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-semibold disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Вкл все</span>
          </button>
          <button
            type="button"
            disabled={isBulkMutating}
            onClick={onPauseAll}
            className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 text-xs font-semibold disabled:opacity-50"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Пауза</span>
          </button>
        </div>

        {/* Source search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Найти источник..."
            className="w-full pl-8 pr-8 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2481cc]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Add RSS form */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white dark:bg-[#17212b] border border-[#2481cc]/40 p-3.5 space-y-2.5 text-xs animate-fade-in"
        >
          <div className="font-bold text-slate-900 dark:text-white">Новый RSS-источник</div>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Название источника"
            className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10"
          />
          <input
            type="url"
            required
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://example.com/rss.xml"
            className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 font-mono"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10"
            >
              {folders.map((f) => (
                <option key={f.id} value={f.slug}>
                  {f.icon} {f.title}
                </option>
              ))}
            </select>
            <select
              value={newProtocol}
              onChange={(e) => setNewProtocol(e.target.value as 'rss' | 'atom' | 'json')}
              className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10"
            >
              <option value="rss">RSS</option>
              <option value="atom">Atom</option>
              <option value="json">JSON Feed</option>
            </select>
          </div>
          {validationMsg && (
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-300">
              {validationMsg}
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleValidate}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 font-medium"
            >
              Проверить
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-3.5 py-1.5 rounded-xl bg-[#2481cc] text-white font-semibold disabled:opacity-50"
            >
              {isCreating ? 'Добавление...' : 'Создать'}
            </button>
          </div>
        </form>
      )}

      {/* Folder chips */}
      {folders.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors ${
              categoryFilter === ''
                ? 'bg-[#2481cc] text-white'
                : 'bg-white dark:bg-[#17212b] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10'
            }`}
          >
            Все ({watchers.length})
          </button>
          {folders.map((folder) => {
            const active = categoryFilter === folder.slug;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(folder.slug);
                  setNewCategory(folder.slug);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-colors ${
                  active
                    ? 'bg-[#2481cc] text-white'
                    : 'bg-white dark:bg-[#17212b] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10'
                }`}
              >
                <span>{folder.icon}</span>
                <span>{folder.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Watchers list */}
      <div className="space-y-2">
        {visibleWatchers.map((w) => {
          const isToggling = togglingWatcherIds.has(w.id);
          const isTriggering = triggeringWatcherIds.has(w.id);
          const folder = folderMap.get(w.category);

          return (
            <div
              key={w.id}
              className="rounded-2xl bg-white dark:bg-[#17212b] border border-slate-200/80 dark:border-white/[0.08] p-3 flex items-center justify-between gap-2.5"
            >
              <button
                type="button"
                onClick={() => onOpenWatcherFeed?.(w.slug, w.title)}
                className="min-w-0 flex-1 space-y-1 text-left active:opacity-70"
                title="Открыть ленту этого фида"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm leading-none shrink-0">{folder?.icon || '📡'}</span>
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {w.title}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                  <span>+{w.totalItemsIngested}</span>
                  <span>·</span>
                  <span>{formatRelativeTime(w.lastPingAt)}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      w.enabled
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {w.enabled ? w.status : 'PAUSED'}
                  </span>
                </div>
                {w.lastError && (
                  <div className="flex items-center gap-1 text-[10px] text-rose-500 dark:text-rose-400 truncate">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="truncate">{w.lastError}</span>
                  </div>
                )}
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isTriggering}
                  onClick={() => onTriggerWatcher(w)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 active:bg-slate-200 dark:active:bg-white/15 disabled:opacity-50"
                  aria-label={`Опросить ${w.title}`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTriggering ? 'animate-spin' : ''}`} />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={w.enabled}
                  disabled={isToggling}
                  onClick={() => onToggleWatcher(w.id, !w.enabled)}
                  className={`relative w-11 h-6 rounded-full transition-colors flex items-center px-0.5 ${
                    w.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/20'
                  } disabled:opacity-50`}
                  aria-label={`Переключить ${w.title}`}
                >
                  {isToggling ? (
                    <Loader2 className="w-4 h-4 text-white animate-spin mx-auto" />
                  ) : (
                    <span
                      className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        w.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  )}
                </button>
              </div>
            </div>
          );
        })}

        {visibleWatchers.length === 0 && (
          <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
            Источники не найдены
          </div>
        )}
      </div>
    </div>
  );
};
