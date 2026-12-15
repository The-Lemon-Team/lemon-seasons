import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Folder,
  FolderPlus,
  Pencil,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { WatcherFolder, WatcherState } from '../../types';
import {
  SavedFeedSet,
  WATCHER_PRESET_EMOJIS,
  sameSlugSet,
} from '../feedSets';

export interface MobileFeedsSheetProps {
  isOpen: boolean;
  initialMode?: 'browse' | 'save';
  onClose: () => void;
  folders: WatcherFolder[];
  watchers: WatcherState[];
  initialCategory?: string;
  selectedWatchers: string[];
  savedFeedSets: SavedFeedSet[];
  activeFeedSet?: SavedFeedSet | null;
  recentWatchers?: string[];
  onApplyWatchers: (
    slugs: string[],
    toastLabel?: string,
    options?: { presetId?: string | null; keepActivePreset?: boolean }
  ) => void;
  onSaveFeedSet: (name: string, slugs: string[], emoji?: string) => SavedFeedSet | null;
  onResaveFeedSet?: (
    id: string,
    slugs: string[],
    patch?: { name?: string; emoji?: string }
  ) => SavedFeedSet | null;
  onDeleteFeedSet: (id: string) => void;
}

const SELECTED_ONLY_TAB = '__selected__';

export const MobileFeedsSheet: React.FC<MobileFeedsSheetProps> = ({
  isOpen,
  initialMode = 'browse',
  onClose,
  folders,
  watchers,
  initialCategory = '',
  selectedWatchers,
  savedFeedSets,
  activeFeedSet = null,
  recentWatchers = [],
  onApplyWatchers,
  onSaveFeedSet,
  onResaveFeedSet,
  onDeleteFeedSet,
}) => {
  const [draftSlugs, setDraftSlugs] = useState<Set<string>>(() => new Set(selectedWatchers));
  const [editingSetId, setEditingSetId] = useState<string | null>(activeFeedSet?.id || null);
  const [categoryTab, setCategoryTab] = useState<string>(initialCategory);
  const [query, setQuery] = useState<string>('');
  const [formMode, setFormMode] = useState<'none' | 'create' | 'edit'>('none');
  const [setName, setSetName] = useState('');
  const [setEmoji, setSetEmoji] = useState('📁');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDraftSlugs(new Set(selectedWatchers));
    setEditingSetId(activeFeedSet?.id || null);
    setCategoryTab(initialCategory || '');
    setQuery('');
    setFeedbackMsg(null);
    if (initialMode === 'save' && selectedWatchers.length > 0) {
      setFormMode('create');
      setSetName('');
      setSetEmoji('📁');
    } else {
      setFormMode('none');
      setSetName('');
      setSetEmoji('📁');
    }
  }, [isOpen, initialMode, selectedWatchers, activeFeedSet?.id, initialCategory]);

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

  useEffect(() => {
    if (!feedbackMsg) return;
    const timer = window.setTimeout(() => setFeedbackMsg(null), 2200);
    return () => window.clearTimeout(timer);
  }, [feedbackMsg]);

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

  const draftArray = useMemo(() => Array.from(draftSlugs), [draftSlugs]);

  const editingSet = useMemo(
    () => (editingSetId ? savedFeedSets.find((s) => s.id === editingSetId) || null : null),
    [editingSetId, savedFeedSets]
  );

  const isEditingSetDirty = useMemo(() => {
    if (!editingSet || draftArray.length === 0) return false;
    return !sameSlugSet(draftArray, editingSet.slugs);
  }, [editingSet, draftArray]);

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
    const slugs = draftArray;
    const label =
      slugs.length === 0
        ? 'Показаны все фиды'
        : slugs.length === 1
        ? `Фид: ${watcherBySlug.get(slugs[0])?.title || slugs[0]}`
        : `Выбрано фидов: ${slugs.length}`;
    onApplyWatchers(slugs, label, {
      presetId: editingSet && slugs.length > 0 ? editingSet.id : null,
      keepActivePreset: Boolean(editingSet),
    });
    onClose();
  };

  const handleQuickOpenSingle = (w: WatcherState) => {
    onApplyWatchers([w.slug], `Фид: ${w.title}`, { presetId: null });
    onClose();
  };

  const handlePickPresetIntoDraft = (set: SavedFeedSet) => {
    if (editingSetId === set.id && sameSlugSet(draftArray, set.slugs)) {
      onApplyWatchers(set.slugs, `Пресет «${set.name}» (${set.slugs.length})`, {
        presetId: set.id,
      });
      onClose();
      return;
    }
    setEditingSetId(set.id);
    setDraftSlugs(new Set(set.slugs));
    setFormMode('none');
  };

  const handleApplySavedSetNow = (set: SavedFeedSet) => {
    onApplyWatchers(set.slugs, `Пресет «${set.name}» (${set.slugs.length})`, {
      presetId: set.id,
    });
    onClose();
  };

  const handleStartEditSet = (set: SavedFeedSet) => {
    setEditingSetId(set.id);
    setDraftSlugs(new Set(set.slugs));
    setSetName(set.name);
    setSetEmoji(set.emoji || '📁');
    setFormMode('edit');
  };

  const handleQuickResaveEditingSet = () => {
    if (!editingSet || draftArray.length === 0 || !onResaveFeedSet) return;
    const updated = onResaveFeedSet(editingSet.id, draftArray);
    if (updated) {
      setFeedbackMsg(`Папка «${updated.name}» обновлена (${updated.slugs.length})`);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = setName.trim();
    if (!trimmed || draftArray.length === 0) return;

    if (formMode === 'edit' && editingSet && onResaveFeedSet) {
      const updated = onResaveFeedSet(editingSet.id, draftArray, {
        name: trimmed,
        emoji: setEmoji,
      });
      if (updated) {
        setFormMode('none');
        setFeedbackMsg(`Папка «${updated.name}» сохранена`);
      }
      return;
    }

    const saved = onSaveFeedSet(trimmed, draftArray, setEmoji);
    if (saved) {
      setEditingSetId(saved.id);
      setFormMode('none');
      setSetName('');
      setFeedbackMsg(`Создана папка «${saved.name}»`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Пресеты и выбор фидов"
    >
      <div
        className="w-full sm:max-w-xl h-[90vh] sm:h-auto sm:max-h-[86vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#17212b] border-t sm:border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 pt-3 pb-2.5 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/12 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
              <Folder className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Пресеты и выбор фидов
                </h3>
                {draftSlugs.size > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6]">
                    {draftSlugs.size}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Папки с сохранённым фильтром источников — можно пересохранять
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10 cursor-pointer"
            aria-label="Закрыть выбор фидов"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Saved Presets + Dirty Banner */}
        <div className="px-4 py-2.5 space-y-2 border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/60 dark:bg-[#121a22]/60 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Мои папки-пресеты ({savedFeedSets.length})
            </div>
            {feedbackMsg && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <Check className="w-3 h-3" />
                <span>{feedbackMsg}</span>
              </span>
            )}
          </div>

          {savedFeedSets.length === 0 ? (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Отметьте нужные фиды ниже и нажмите «Сохранить список», чтобы создать папку-пресет.
            </div>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 touch-scroll">
              {savedFeedSets.map((set) => {
                const isSelectedSet = editingSetId === set.id;
                const matchesDraft = sameSlugSet(set.slugs, draftArray);
                return (
                  <div
                    key={set.id}
                    className={`inline-flex items-center rounded-xl border text-xs shrink-0 transition-colors ${
                      isSelectedSet
                        ? 'bg-indigo-500/15 border-indigo-500/50 text-indigo-700 dark:text-indigo-200'
                        : matchesDraft
                        ? 'bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-200'
                        : 'bg-white dark:bg-[#18222d] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handlePickPresetIntoDraft(set)}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 font-semibold cursor-pointer"
                      title="Загрузить каналы папки (повторный клик — сразу применить)"
                    >
                      <span>{set.emoji || '📁'}</span>
                      <span className="max-w-[130px] truncate">{set.name}</span>
                      <span className="text-[10px] font-mono opacity-75">{set.slugs.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySavedSetNow(set)}
                      className="p-1.5 text-[#2481cc] dark:text-[#64b5f6] hover:bg-[#2481cc]/10 rounded-lg cursor-pointer"
                      title={`Переключиться на «${set.name}»`}
                      aria-label={`Переключиться на ${set.name}`}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    {onResaveFeedSet && (
                      <button
                        type="button"
                        onClick={() => handleStartEditSet(set)}
                        className="p-1.5 opacity-60 hover:opacity-100 hover:text-amber-500 cursor-pointer"
                        title={`Редактировать «${set.name}»`}
                        aria-label={`Редактировать ${set.name}`}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteFeedSet(set.id);
                        if (editingSetId === set.id) {
                          setEditingSetId(null);
                          if (formMode === 'edit') setFormMode('none');
                        }
                      }}
                      className="pr-2 pl-1 py-1.5 opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                      aria-label={`Удалить набор ${set.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Dirty Re-Save Banner */}
          {editingSet && isEditingSetDirty && onResaveFeedSet && (
            <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-amber-900 dark:text-amber-200 font-medium">
                Каналы папки <strong>«{editingSet.name}»</strong> изменены (
                {editingSet.slugs.length} → {draftArray.length})
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleQuickResaveEditingSet}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>Пересохранить</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSetName('');
                    setSetEmoji('📁');
                    setFormMode('create');
                  }}
                  className="px-2 py-1 rounded-lg bg-white/80 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                >
                  Как новый
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Search + Recent + Category Filter */}
        <div className="px-4 py-2.5 space-y-2 border-b border-slate-100 dark:border-white/[0.06] shrink-0">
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 border transition-colors cursor-pointer ${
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
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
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
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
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
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 transition-colors cursor-pointer ${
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

          {visibleWatchers.length > 0 && (
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Показано: {visibleWatchers.length}</span>
              <button
                type="button"
                onClick={handleToggleVisibleGroup}
                className="font-semibold text-[#2481cc] dark:text-[#64b5f6] cursor-pointer"
              >
                {allVisibleSelected ? 'Снять все показанные' : 'Выбрать все показанные'}
              </button>
            </div>
          )}
        </div>

        {/* Watchers list */}
        <div className="flex-1 overflow-y-auto touch-scroll px-3 py-2 space-y-1.5 min-h-[180px]">
          {visibleWatchers.map((w) => {
            const checked = draftSlugs.has(w.slug);
            const folder = folderMap.get(w.category);
            return (
              <div
                key={w.id}
                onClick={() => toggleSlug(w.slug)}
                role="checkbox"
                aria-checked={checked}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    toggleSlug(w.slug);
                  }
                }}
                className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors active:scale-[0.995] cursor-pointer select-none ${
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
                  className="p-2 rounded-xl text-slate-400 hover:text-[#2481cc] active:bg-slate-200 dark:active:bg-white/10 shrink-0 cursor-pointer"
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

        {/* Inline Save / Edit Preset Folder form */}
        {formMode !== 'none' && draftSlugs.size > 0 && (
          <form
            onSubmit={handleSubmitForm}
            className="px-4 py-2.5 border-t border-slate-200/80 dark:border-white/10 bg-indigo-500/10 space-y-2 animate-fade-in shrink-0"
          >
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {WATCHER_PRESET_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setSetEmoji(em)}
                  className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    setEmoji === em
                      ? 'bg-indigo-500/25 border border-indigo-500'
                      : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                placeholder={
                  formMode === 'edit'
                    ? 'Новое название папки...'
                    : 'Название папки-пресета (напр. AI + Хабр)'
                }
                autoFocus
                maxLength={36}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1621] border border-indigo-500/40 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!setName.trim()}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40 shrink-0 cursor-pointer"
              >
                {formMode === 'edit' ? 'Обновить' : 'Сохранить'}
              </button>
              <button
                type="button"
                onClick={() => setFormMode('none')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Отменить сохранение"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Sticky footer actions */}
        <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-[#121a22] flex items-center gap-2 shrink-0">
          {draftSlugs.size > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftSlugs(new Set());
                  setEditingSetId(null);
                  setFormMode('none');
                  if (categoryTab === SELECTED_ONLY_TAB) setCategoryTab('');
                }}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 active:bg-slate-200 dark:active:bg-white/10 shrink-0 cursor-pointer"
                title="Сбросить выбор"
                aria-label="Сбросить выбор фидов"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {editingSet && isEditingSetDirty && onResaveFeedSet ? (
                <button
                  type="button"
                  onClick={handleQuickResaveEditingSet}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shrink-0 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Пересохранить</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (formMode === 'create') {
                      setFormMode('none');
                    } else {
                      setSetName('');
                      setSetEmoji('📁');
                      setFormMode('create');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border shrink-0 transition-colors cursor-pointer ${
                    formMode === 'create'
                      ? 'bg-indigo-500/15 border-indigo-500/50 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Сохранить список</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleApply}
            className="flex-1 py-2.5 rounded-xl bg-[#2481cc] hover:bg-[#1c6bad] active:bg-[#195f9a] text-white text-sm font-semibold shadow-sm cursor-pointer"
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
