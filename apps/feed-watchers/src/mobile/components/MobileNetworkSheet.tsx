import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Loader2,
  Radio,
  RotateCcw,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import {
  CustomUrlsMap,
  EndpointProbeResult,
  NETWORK_PRESETS,
  NetworkMode,
  probeWatchersEndpoint,
  resolveApiBaseUrl,
} from '../networkEnv';

export interface MobileNetworkSheetProps {
  isOpen: boolean;
  onClose: () => void;
  networkMode: NetworkMode;
  onSelectNetworkMode: (mode: NetworkMode) => void;
  customUrls: CustomUrlsMap;
  onUpdateCustomUrl: (mode: NetworkMode, url: string) => void;
}

const MODES: NetworkMode[] = ['lan', 'tailscale'];

export const MobileNetworkSheet: React.FC<MobileNetworkSheetProps> = ({
  isOpen,
  onClose,
  networkMode,
  onSelectNetworkMode,
  customUrls,
  onUpdateCustomUrl,
}) => {
  const [draftUrls, setDraftUrls] = useState<Record<NetworkMode, string>>({
    lan: resolveApiBaseUrl('lan', customUrls),
    tailscale: resolveApiBaseUrl('tailscale', customUrls),
  });
  const [probes, setProbes] = useState<Partial<Record<NetworkMode, EndpointProbeResult>>>({});
  const [probing, setProbing] = useState(false);

  const runProbes = useCallback(async (urls: Record<NetworkMode, string>) => {
    setProbing(true);
    try {
      const results = await Promise.all(
        MODES.map((m) => probeWatchersEndpoint(m, urls[m]))
      );
      const map: Partial<Record<NetworkMode, EndpointProbeResult>> = {};
      for (const r of results) map[r.mode] = r;
      setProbes(map);
    } finally {
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const nextDraft: Record<NetworkMode, string> = {
      lan: resolveApiBaseUrl('lan', customUrls),
      tailscale: resolveApiBaseUrl('tailscale', customUrls),
    };
    setDraftUrls(nextDraft);
    void runProbes(nextDraft);
  }, [isOpen, customUrls, runProbes]);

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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Настройки подключения LAN и Tailscale"
    >
      <div
        className="w-full max-w-lg max-h-[88vh] rounded-t-3xl bg-white dark:bg-[#17212b] border-t border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#2481cc]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Подключение к Lemon Watchers
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 active:bg-slate-100 dark:active:bg-white/10"
            aria-label="Закрыть настройки сети"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto touch-scroll pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {MODES.map((mode) => {
            const preset = NETWORK_PRESETS[mode];
            const active = networkMode === mode;
            const probe = probes[mode];
            const currentValue = draftUrls[mode];
            const isModified = currentValue.trim() !== resolveApiBaseUrl(mode, customUrls);
            const isNonDefault = currentValue.trim() !== preset.defaultUrl;

            return (
              <div
                key={mode}
                className={`p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                  active
                    ? mode === 'lan'
                      ? 'border-[#2481cc] bg-[#2481cc]/[0.06]'
                      : 'border-violet-500 bg-violet-500/[0.06]'
                    : 'border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectNetworkMode(mode)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1"
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        mode === 'lan'
                          ? 'bg-[#2481cc]/15 text-[#2481cc]'
                          : 'bg-violet-500/15 text-violet-500 dark:text-violet-400'
                      }`}
                    >
                      {mode === 'lan' ? <Wifi className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{preset.label}</span>
                        {active && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.description}
                      </p>
                    </div>
                  </button>
                </div>

                {/* Live ping status */}
                <div className="flex items-center justify-between text-[11px] font-mono">
                  {probing && !probe ? (
                    <span className="inline-flex items-center gap-1.5 text-slate-400">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Проверка...</span>
                    </span>
                  ) : probe ? (
                    probe.ok ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          Доступен · {probe.latencyMs}ms · тем: {probe.foldersCount ?? 0}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-rose-500 dark:text-rose-400 truncate">
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{probe.error || 'Недоступен'}</span>
                      </span>
                    )
                  ) : (
                    <span className="text-slate-400">Не проверено</span>
                  )}

                  {!active && (
                    <button
                      type="button"
                      onClick={() => onSelectNetworkMode(mode)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-sans font-semibold"
                    >
                      Выбрать
                    </button>
                  )}
                </div>

                {/* Endpoint URL input */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    value={currentValue}
                    onChange={(e) =>
                      setDraftUrls((prev) => ({ ...prev, [mode]: e.target.value }))
                    }
                    placeholder={preset.defaultUrl}
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs font-mono bg-white dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#2481cc]"
                  />
                  {isModified && (
                    <button
                      type="button"
                      onClick={() => onUpdateCustomUrl(mode, currentValue)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#2481cc] text-white text-xs font-semibold shrink-0"
                    >
                      OK
                    </button>
                  )}
                  {isNonDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftUrls((prev) => ({ ...prev, [mode]: preset.defaultUrl }));
                        onUpdateCustomUrl(mode, preset.defaultUrl);
                      }}
                      className="p-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-500 shrink-0"
                      title="Сбросить на адрес по умолчанию"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            disabled={probing}
            onClick={() => runProbes(draftUrls)}
            className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 active:bg-slate-200 dark:active:bg-white/15 disabled:opacity-50"
          >
            {probing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radio className="w-4 h-4" />}
            <span>Проверить LAN и Tailscale</span>
          </button>
        </div>
      </div>
    </div>
  );
};
