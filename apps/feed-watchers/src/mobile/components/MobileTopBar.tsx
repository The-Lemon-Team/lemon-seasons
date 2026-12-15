import React from 'react';
import {
  Globe,
  Moon,
  Newspaper,
  RefreshCw,
  Search,
  Settings2,
  Sun,
  Wifi,
  X,
} from 'lucide-react';
import { NetworkMode } from '../networkEnv';
import { SseConnectionState } from '../hooks/useMobileWatchers';

export interface MobileTopBarProps {
  networkMode: NetworkMode;
  onSelectNetworkMode: (mode: NetworkMode) => void;
  onOpenNetworkSettings: () => void;
  sseState: SseConnectionState;
  latencyMs: number | null;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  isLoading: boolean;
  onRefresh: () => void;
  activeTab: 'feed' | 'sources';
  searchOpen: boolean;
  onToggleSearch: () => void;
  searchValue: string;
  onSearchChange: (val: string) => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  networkMode,
  onSelectNetworkMode,
  onOpenNetworkSettings,
  sseState,
  latencyMs,
  isDarkMode,
  onToggleTheme,
  isLoading,
  onRefresh,
  activeTab,
  searchOpen,
  onToggleSearch,
  searchValue,
  onSearchChange,
}) => {
  const statusDotClass =
    sseState === 'connected'
      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
      : sseState === 'connecting'
      ? 'bg-amber-400 animate-pulse'
      : 'bg-rose-500';

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#17212b]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.08] pt-[env(safe-area-inset-top)]">
      <div className="px-3 py-2 flex items-center justify-between gap-2">
        {/* Brand + Live status (tap opens Network Settings) */}
        <button
          type="button"
          onClick={onOpenNetworkSettings}
          className="flex items-center gap-2 min-w-0 text-left active:opacity-75"
          aria-label="Статус сети и настройки подключения"
        >
          <div className="relative w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-500 shrink-0">
            <Newspaper className="w-4 h-4" />
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#17212b] ${statusDotClass}`}
            />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-slate-900 dark:text-white leading-tight truncate">
              Watchers
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-tight flex items-center gap-1 whitespace-nowrap">
              <span>
                {sseState === 'connected' ? 'LIVE' : sseState === 'connecting' ? 'SYNC' : 'OFF'}
              </span>
              {latencyMs !== null && <span>· {latencyMs}ms</span>}
              <Settings2 className="w-2.5 h-2.5 opacity-70" />
            </div>
          </div>
        </button>

        {/* LAN / Tailscale quick toggle */}
        <div
          className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200/90 dark:border-white/10 shrink-0"
          role="group"
          aria-label="Переключатель сети LAN и Tailscale"
        >
          <button
            type="button"
            onClick={() => onSelectNetworkMode('lan')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold transition-all ${
              networkMode === 'lan'
                ? 'bg-[#2481cc] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Wifi className="w-3 h-3" />
            <span>LAN</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectNetworkMode('tailscale')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold transition-all ${
              networkMode === 'tailscale'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Globe className="w-3 h-3" />
            <span>TS</span>
          </button>
        </div>

        {/* Compact right utility icons */}
        <div className="flex items-center gap-0.5 shrink-0">
          {activeTab === 'feed' && (
            <button
              type="button"
              onClick={onToggleSearch}
              className={`p-2 rounded-xl transition-colors ${
                searchOpen || searchValue
                  ? 'bg-[#2481cc]/15 text-[#2481cc]'
                  : 'text-slate-500 dark:text-slate-300 active:bg-slate-100 dark:active:bg-white/10'
              }`}
              aria-label="Поиск"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-xl text-slate-500 dark:text-slate-300 active:bg-slate-100 dark:active:bg-white/10"
            aria-label="Обновить"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl text-slate-500 dark:text-slate-300 active:bg-slate-100 dark:active:bg-white/10"
            aria-label="Переключить тему"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {activeTab === 'feed' && searchOpen && (
        <div className="px-3 pb-2.5 animate-fade-in">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Поиск по заголовку или теме..."
              autoFocus
              className="w-full pl-9 pr-8 py-2 rounded-xl text-sm bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2481cc]"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400"
                aria-label="Очистить поиск"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
