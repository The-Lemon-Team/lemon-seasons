import React, { useEffect, useState } from 'react';
import { ExternalLink, EyeOff, Loader2, Send, X } from 'lucide-react';
import { openExternalUrl, tapHaptic } from '@lemon/mobile-shell';
import { WatcherFolder, WatcherStreamItem } from '../../types';
import { formatDateTime } from '../utils/formatTime';
import { decodeHtmlEntities } from '../utils/decodeHtml';

export interface MobileDetailSheetProps {
  item: WatcherStreamItem | null;
  folder?: WatcherFolder;
  busy: boolean;
  onClose: () => void;
  onPromote: (id: string) => Promise<{ item: WatcherStreamItem; article: any } | null>;
  onDismiss: (id: string) => Promise<{ item: WatcherStreamItem } | null>;
  onSelectTag: (tag: string) => void;
}

export const MobileDetailSheet: React.FC<MobileDetailSheetProps> = ({
  item,
  folder,
  busy,
  onClose,
  onPromote,
  onDismiss,
  onSelectTag,
}) => {
  const [imgBroken, setImgBroken] = useState(false);

  useEffect(() => {
    setImgBroken(false);
  }, [item?.id]);

  // AGENTS.md §7: Escape key listener with reliable cleanup
  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const isPromoted = item.status === 'PROMOTED';
  const isDismissed = item.status === 'DISMISSED';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Подробности новости"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] rounded-t-3xl bg-white dark:bg-[#17212b] border-t border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle & close */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base leading-none">{folder?.icon || '📡'}</span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
              {item.watcherTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 active:bg-slate-100 dark:active:bg-white/10"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto touch-scroll p-4 space-y-3.5">
          {item.imageUrl && !imgBroken && (
            <img
              src={item.imageUrl}
              alt=""
              onError={() => setImgBroken(true)}
              className="w-full max-h-56 object-cover rounded-2xl bg-slate-100 dark:bg-white/5"
            />
          )}

          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
            <span>{formatDateTime(item.pubDate || item.createdAt)}</span>
            {item.author && item.author !== item.watcherTitle && (
              <>
                <span>·</span>
                <span className="truncate">{item.author}</span>
              </>
            )}
            {folder && (
              <>
                <span>·</span>
                <span>{folder.title}</span>
              </>
            )}
          </div>

          <h2 className="text-lg font-bold leading-snug text-slate-900 dark:text-white">
            {decodeHtmlEntities(item.title)}
          </h2>

          {item.teaser && (
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
              {decodeHtmlEntities(item.teaser)}
            </p>
          )}

          {item.categories && item.categories.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {item.categories.slice(0, 8).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    onSelectTag(tag);
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (item.url) {
                  e.preventDefault();
                  void tapHaptic('light');
                  void openExternalUrl(item.url);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2481cc] dark:text-[#64b5f6] pt-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="truncate max-w-[280px]">Открыть оригинал</span>
            </a>
          )}
        </div>

        {/* Sticky footer actions */}
        <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#121a22] flex items-center gap-2">
          {!isDismissed && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                await onDismiss(item.id);
                onClose();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-sm font-semibold active:bg-slate-200/70 dark:active:bg-white/10 disabled:opacity-50"
            >
              <EyeOff className="w-4 h-4" />
              <span>Скрыть</span>
            </button>
          )}

          {!isPromoted && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                await onPromote(item.id);
                onClose();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 active:bg-emerald-500 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>В шину</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
