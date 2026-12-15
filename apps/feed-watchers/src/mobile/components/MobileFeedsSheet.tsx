import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  Radio,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { WatcherFolder, WatcherState } from '../../types';
import { SavedFeedSet, sameSlugSet } from '../feedSets';

export interface MobileFeedsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  folders: WatcherFolder[];
  watchers: WatcherState[];
  initialCategory?: string;
  selectedWatchers: string[];
  savedFeedSets: SavedFeedSet[];
  recentWatchers: string[];
  onApplyWatchers: (slugs: string[], toastLabel?: string) => void;
  onSaveFeedSet: (name: string, slugs: string[]) => SavedFeedSet | null;
  onDeleteFeedSet: (id: string) => void;
}

const SELECTED_ONLY_TAB = '__selected__';

export const MobileFeedsSheet: React.FC<MobileFeedsSheetProps> = ({
  isOpen,
  onClose,
  folders,
  watchers,
  initialCategory = '',
  selectedWatchers,
  savedFeedSets,
  recentWatchers,
  onApplyWatchers,
  onSaveFeedSet,
  onDeleteFeedSet,
}) => {
  const [draftSlugs, setDraftSlugs] = useState<Set<string>>(() => new Set(selectedWatchers));
  const [categoryTab, setCategoryTab] = useState<string>(initialCategory);
  const [query, setQuery] = useState<string>('');
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [setName, setSetName] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDraftSlugs(new Set(selectedWatchers));
    setCategoryTab(initialCategory || '');
    setQuery('');
    setShowSaveForm(false);
    setSetName('');
  }, [isOpen, selectedWatchers, initialCategory]);

  // AGENTS.md §7: Escape key listener with reliable cleanup
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const folderMap = useMemo(() => {
    const map = new Map<string, WatcherFolder>();
    for (const f of folders) map.set(f.slug, f);
    return map;
  }, [folders]);

  const watcherBySlug = useMemo(() => {
    const map = new Map<string, WatcherState>();
    for (const w of watchers) map.set(w.slug, w);
    return map;
  }, [watchers]);

  const visibleWatchers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return watchers.filter((w) => {
      if (categoryTab === SELECTED_ONLY_TAB) {
        if (!draftSlugs.has(w.slug)) return false;
      } else if (categoryTab && w.category !== categoryTab) {
        return false;
      }
      if (q) {
        const matchTitle = w.title.toLowerCase().includes(q);
        const matchSlug = w.slug.toLowerCase().includes(q);
        const folderTitle = folderMap.get(w.category)?.title.toLowerCase() || '';
        if (!matchTitle && !matchSlug && !folderTitle.includes(q)) return false;
      }
      return true;
    });
  }, [watchers, categoryTab, draftSlugs, query, folderMap]);

  const recentWatcherItems = useMemo(
    () =>
      recentWatchers
        .map((slug) => watcherBySlug.get(slug))
        .filter((w): w is WatcherState => Boolean(w)),
    [recentWatchers, watcherBySlug]
  );

  const allVisibleSelected = useMemo(() => {
    if (visibleWatchers.length === 0) return false;
    return visibleWatchers.every((w) => draftSlugs.has(w.slug));
  }, [visibleWatchers, draftSlugs]);

  if (!isOpen) return null;

  const toggleSlug = (slug: string) => {
    setDraftSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const handleToggleVisibleGroup = () => {
    setDraftSlugs((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const w of visibleWatchers) next.delete(w.slug);
      } else {
        for (const w of visibleWatchers) next.add(w.slug);
      }
      return next;
    });
  };

  const handleApply = () => {
    const slugs = Array.from(draftSlugs);
    const label =
      slugs.length === 0
        ? 'Показаны все фиды'
        : slugs.length === 1
        ? `Фид: ${watcherBySlug.get(slugs[0])?.title || slugs[0]}`
        : `Выбрано фидов: ${slugs.length}`;
    onApplyWatchers(slugs, label);
    onClose();
  };

  const handleQuickOpenSingle = (w: WatcherState) => {
    onApplyWatchers([w.slug], `Фид: ${w.title}`);
    onClose();
  };

  const handleApplySavedSet = (set: SavedFeedSet) => {
    onApplyWatchers(set.slugs, `Набор «${set.name}» (${set.slugs.length})`);
    onClose();
  };

  const handleSaveCurrentSet = (e: React.FormEvent) => {
    e.preventDefault();
    const slugs = Array.from(draftSlugs);
    if (!setName.trim() || slugs.length === 0) return;
    const saved = onSaveFeedSet(setName.trim(), slugs);
    if (saved) {
      setShowSaveForm(false);
      setSetName('');
    }
  };

  const draftArray = Array.from(draftSlugs);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Выбор фидов и наборов"
    >
      <div
        className="w-full max-w-lg h-[88vh] rounded-t-3xl bg-white dark:bg-[#17212b] border-t border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 pt-3 pb-2.5 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-4 h-4 text-[#2481cc] shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Выбор фидов
            </h3>
            {draftSlugs.size > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6]">
                {draftSlugs.size}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 active:bg-slate-100 dark:active:bg-white/10"
            aria-label="Закрыть выбор фидов"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Saved Sets + Category Filter */}
        <div className="px-4 py-2.5 space-y-2.5 border-b border-slate-100 dark:border-white/[0.06]">
          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Поиск среди ${watchers.length} фидов...`}
              className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2481cc]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Очистить поиск"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Saved Feed Sets ("Мои наборы") */}
          {savedFeedSets.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Мои наборы
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {savedFeedSets.map((set) => {
                  const isActive = sameSlugSet(set.slugs, draftArray);
                  return (
                    <div
                      key={set.id}
                      className={`inline-flex items-center rounded-full border text-xs shrink-0 transition-colors ${
                        isActive
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-white/[0.06] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleApplySavedSet(set)}
                        className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 font-semibold"
                      >
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                        <span>{set.name}</span>
                        <span className="text-[10px] font-mono opacity-70">{set.slugs.length}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFeedSet(set.id)}
                        className="pr-2 pl-0.5 py-1 opacity-60 active:opacity-100"
                        aria-label={`Удалить набор ${set.name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent feeds quick chips */}
          {!query && recentWatcherItems.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-semibold text-slate-400 shrink-0">Недавние:</span>
              {recentWatcherItems.map((rw) => {
                const checked = draftSlugs.has(rw.slug);
                return (
                  <button
                    key={rw.slug}
                    type="button"
                    onClick={() => toggleSlug(rw.slug)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 border transition-colors ${
                      checked
                        ? 'bg-[#2481cc]/15 border-[#2481cc]/40 text-[#2481cc] dark:text-[#64b5f6]'
                        : 'bg-slate-100/80 dark:bg-white/[0.05] border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                    <span className="max-w-[130px] truncate">{rw.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Category filter chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setCategoryTab('')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ${
                categoryTab === ''
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
              }`}
            >
              Все ({watchers.length})
            </button>
            {draftSlugs.size > 0 && (
              <button
                type="button"
                onClick={() => setCategoryTab(SELECTED_ONLY_TAB)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ${
                  categoryTab === SELECTED_ONLY_TAB
                    ? 'bg-[#2481cc] text-white'
                    : 'bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6]'
                }`}
              >
                Выбрано ({draftSlugs.size})
              </button>
            )}
            {folders.map((folder) => {
              const active = categoryTab === folder.slug;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setCategoryTab(folder.slug)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>{folder.icon}</span>
                  <span>{folder.title}</span>
                </button>
              );
            })}
          </div>

          {/* Group select helper when viewing a category or search */}
          {(categoryTab !== '' || query.trim().length > 0) && visibleWatchers.length > 0 && (
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">
                Показано: {visibleWatchers.length}
              </span>
              <button
                type="button"
                onClick={handleToggleVisibleGroup}
                className="font-semibold text-[#2481cc] dark:text-[#64b5f6]"
              >
                {allVisibleSelected ? 'Снять все показанные' : 'Выбрать все показанные'}
              </button>
            </div>
          )}
        </div>

        {/* Watchers list */}
        <div className="flex-1 overflow-y-auto touch-scroll px-3 py-2 space-y-1.5">
          {visibleWatchers.map((w) => {
            const checked = draftSlugs.has(w.slug);
            const folder = folderMap.get(w.category);
            return (
              <div
                key={w.id}
                onClick={() => toggleSlug(w.slug)}
                className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors active:scale-[0.995] ${
                  checked
                    ? 'bg-[#2481cc]/10 border-[#2481cc]/45'
                    : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.07]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-[#2481cc] border-[#2481cc] text-white'
                        : 'border-slate-300 dark:border-white/25 bg-white dark:bg-[#0e1621]'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs leading-none shrink-0">{folder?.icon || '📡'}</span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {w.title}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>+{w.totalItemsIngested}</span>
                      {folder && (
                        <>
                          <span>·</span>
                          <span className="truncate">{folder.title}</span>
                        </>
                      )}
                      {!w.enabled && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-500/20 text-slate-500 dark:text-slate-300">
                          PAUSED
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1-tap open ONLY this single feed */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleQuickOpenSingle(w);
                  }}
                  className="p-2 rounded-xl text-slate-400 active:bg-slate-200 dark:active:bg-white/10 shrink-0"
                  title="Открыть только этот фид"
                  aria-label={`Открыть только ${w.title}`}
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}

          {visibleWatchers.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Фиды не найдены
            </div>
          )}
        </div>

        {/* Optional inline Save Set form */}
        {showSaveForm && draftSlugs.size > 0 && (
          <form
            onSubmit={handleSaveCurrentSet}
            className="px-4 py-2.5 border-t border-slate-200/80 dark:border-white/10 bg-amber-500/10 flex items-center gap-2 animate-fade-in"
          >
            <input
              type="text"
              value={setName}
              onChange={(e) => setSetName(e.target.value)}
              placeholder="Название набора (напр. AI + Хабр)"
              autoFocus
              maxLength={32}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1621] border border-amber-500/40 text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!setName.trim()}
              className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold disabled:opacity-40 shrink-0"
            >
              Сохранить
            </button>
          </form>
        )}

        {/* Sticky footer actions */}
        <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-[#121a22] flex items-center gap-2">
          {draftSlugs.size > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftSlugs(new Set());
                  setShowSaveForm(false);
                  if (categoryTab === SELECTED_ONLY_TAB) setCategoryTab('');
                }}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 active:bg-slate-200 dark:active:bg-white/10 shrink-0"
                title="Сбросить выбор"
                aria-label="Сбросить выбор фидов"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowSaveForm((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border shrink-0 transition-colors ${
                  showSaveForm
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                }`}
              >
                <BookmarkPlus className="w-4 h-4" />
                <span>Набор</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleApply}
            className="flex-1 py-2.5 rounded-xl bg-[#2481cc] active:bg-[#1c6bad] text-white text-sm font-semibold shadow-sm"
          >
            {draftSlugs.size > 0
              ? `Показать фиды (${draftSlugs.size})`
              : 'Показать все фиды'}
          </button>
        </div>
      </div>
    </div>
  );
};
