import React from 'react';
import {
  Check,
  FolderPlus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SavedFeedSet } from '../mobile/feedSets';

export interface WatchersPresetsBarProps {
  presets: SavedFeedSet[];
  activePreset: SavedFeedSet | null;
  selectedWatchers: string[];
  isPresetDirty: boolean;
  lastSavedSetId?: string | null;
  onSelectPreset: (id: string) => void;
  onResaveActivePreset: () => void;
  onRevertActivePreset: () => void;
  onClearWatchers?: () => void;
  onOpenPresetsSheet: (mode?: 'browse' | 'save') => void;
}

export const WatchersPresetsBar: React.FC<WatchersPresetsBarProps> = ({
  presets,
  activePreset,
  selectedWatchers,
  isPresetDirty,
  lastSavedSetId,
  onSelectPreset,
  onResaveActivePreset,
  onRevertActivePreset,
  onClearWatchers,
  onOpenPresetsSheet,
}) => {
  const hasSelection = selectedWatchers.length > 0;
  const showSaveNew = hasSelection && (!activePreset || isPresetDirty);

  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto overflow-y-hidden py-0.5 no-scrollbar touch-scroll"
      aria-label="Пресеты каналов Watchers"
    >
      {/* Picker / Manager trigger */}
      <button
        type="button"
        onClick={() => onOpenPresetsSheet('browse')}
        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors cursor-pointer select-none ${
          hasSelection || activePreset
            ? 'bg-indigo-500/12 dark:bg-indigo-500/20 border-indigo-500/40 text-indigo-700 dark:text-indigo-200'
            : 'bg-slate-100/90 dark:bg-[#131b24] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-[#2481cc]/40 hover:text-[#2481cc] dark:hover:text-[#64b5f6]'
        }`}
        title="Открыть пресеты и мультивыбор фидов"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
        <span>Пресеты</span>
        {selectedWatchers.length > 0 && (
          <span className="font-mono text-[10px] px-1.5 py-0 rounded-full bg-indigo-500/20 text-indigo-700 dark:text-indigo-200">
            {selectedWatchers.length}
          </span>
        )}
      </button>

      {hasSelection && onClearWatchers && (
        <button
          type="button"
          onClick={onClearWatchers}
          className="shrink-0 p-1 rounded-lg border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          title="Сбросить выбранные фиды"
          aria-label="Сбросить выбранные фиды"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {presets.length > 0 && (
        <span className="h-4 w-px bg-slate-200 dark:bg-white/10 shrink-0 mx-0.5" />
      )}

      {/* Saved preset folder pills */}
      {presets.map((preset) => {
        const isActive = activePreset?.id === preset.id;
        const isDirty = isActive && isPresetDirty;
        const isJustSaved = lastSavedSetId === preset.id;

        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            title={
              isDirty
                ? `Пресет «${preset.name}» изменён — нажмите, чтобы вернуть сохранённый список (${preset.slugs.length})`
                : `Папка-пресет «${preset.name}» (${preset.slugs.length} фид.)`
            }
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors cursor-pointer select-none ${
              isActive
                ? isDirty
                  ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/50 text-amber-800 dark:text-amber-200 font-semibold'
                  : 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-semibold'
                : 'bg-white dark:bg-[#17212b] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-indigo-400/50'
            }`}
          >
            <span>{preset.emoji || '📁'}</span>
            <span className="max-w-[140px] truncate">{preset.name}</span>
            <span
              className={`font-mono text-[10px] px-1 py-0 rounded-full ${
                isActive && !isDirty
                  ? 'bg-white/20 text-white'
                  : isDirty
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                  : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
              }`}
            >
              {preset.slugs.length}
            </span>
            {isDirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />}
            {isJustSaved && !isDirty && (
              <Check className="w-3 h-3 text-emerald-300 shrink-0" />
            )}
          </button>
        );
      })}

      {/* Dirty active preset re-save CTA */}
      {activePreset && isPresetDirty && (
        <div className="shrink-0 inline-flex items-center gap-1">
          <button
            type="button"
            onClick={onResaveActivePreset}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs transition-colors cursor-pointer select-none"
            title={`Пересохранить папку «${activePreset.name}» с текущими фидами (${selectedWatchers.length})`}
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>Пересохранить «{activePreset.name}»</span>
          </button>
          <button
            type="button"
            onClick={onRevertActivePreset}
            className="p-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            title="Вернуть сохранённые фиды пресета"
            aria-label="Вернуть сохранённые фиды пресета"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Save selection as new preset */}
      {showSaveNew && (
        <button
          type="button"
          onClick={() => onOpenPresetsSheet('save')}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 transition-colors cursor-pointer select-none"
        >
          <FolderPlus className="w-3.5 h-3.5 shrink-0" />
          <span>{isPresetDirty ? 'Как новый' : 'Сохранить список'}</span>
        </button>
      )}
    </div>
  );
};
