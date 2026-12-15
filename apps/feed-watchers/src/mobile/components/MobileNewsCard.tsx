import React, { useState } from 'react';
import { Check, CheckCircle2, EyeOff, Loader2, Send } from 'lucide-react';
import { WatcherFolder, WatcherStreamItem } from '../../types';
import { formatRelativeTime } from '../utils/formatTime';
import { decodeHtmlEntities } from '../utils/decodeHtml';

export interface MobileNewsCardProps {
  item: WatcherStreamItem;
  folder?: WatcherFolder;
  busy: boolean;
  selectMode: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (item: WatcherStreamItem) => void;
  onSelectWatcher?: (slug: string, title: string) => void;
  onPromote: (id: string) => void;
  onDismiss: (id: string) => void;
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  PROMOTED: {
    label: 'В шине',
    className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  },
  DISMISSED: {
    label: 'Скрыто',
    className: 'bg-slate-500/15 text-slate-500 dark:text-slate-400',
  },
  FAILED: {
    label: 'Ошибка',
    className: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  },
};

export const MobileNewsCard: React.FC<MobileNewsCardProps> = ({
  item,
  folder,
  busy,
  selectMode,
  selected,
  onToggleSelect,
  onOpenDetail,
  onSelectWatcher,
  onPromote,
  onDismiss,
}) => {
  const [imgBroken, setImgBroken] = useState(false);
  const isPromoted = item.status === 'PROMOTED';
  const isDismissed = item.status === 'DISMISSED';
  const statusInfo = STATUS_BADGE[item.status];
  const hasImage = Boolean(item.imageUrl && !imgBroken);

  const handleCardClick = () => {
    if (selectMode) {
      onToggleSelect(item.id);
    } else {
      onOpenDetail(item);
    }
  };

  return (
    <article
      onClick={handleCardClick}
      className={`rounded-2xl bg-white dark:bg-[#17212b] border transition-colors p-3.5 active:scale-[0.995] ${
        selected
          ? 'border-[#2481cc] ring-1 ring-[#2481cc]/40'
          : 'border-slate-200/80 dark:border-white/[0.08]'
      }`}
    >
      {/* Meta row */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {selectMode && (
            <span
              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                selected
                  ? 'bg-[#2481cc] border-[#2481cc] text-white'
                  : 'border-slate-300 dark:border-white/25'
              }`}
            >
              {selected && <Check className="w-3.5 h-3.5" />}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              if (!onSelectWatcher || selectMode) return;
              e.stopPropagation();
              onSelectWatcher(item.watcherSlug, item.watcherTitle);
            }}
            className="flex items-center gap-1.5 min-w-0 text-left active:opacity-70"
            title="Показать только этот фид"
          >
            <span className="text-xs leading-none shrink-0">{folder?.icon || '📡'}</span>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
              {item.watcherTitle}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {statusInfo && (
            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${statusInfo.className}`}>
              {statusInfo.label}
            </span>
          )}
          <span className="text-[11px] font-mono text-slate-400">
            {formatRelativeTime(item.pubDate || item.createdAt)}
          </span>
        </div>
      </div>

      {/* Body + optional thumbnail */}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white line-clamp-3">
            {decodeHtmlEntities(item.title)}
          </h2>
          {item.teaser && (
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300/90 line-clamp-2">
              {decodeHtmlEntities(item.teaser)}
            </p>
          )}
        </div>

        {hasImage && (
          <img
            src={item.imageUrl!}
            alt=""
            loading="lazy"
            onError={() => setImgBroken(true)}
            className="w-20 h-20 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/10"
          />
        )}
      </div>

      {/* Quick actions */}
      {!selectMode && (
        <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.06]">
          {!isDismissed && (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(item.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/[0.06] active:bg-slate-200 dark:active:bg-white/15 disabled:opacity-50"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Скрыть</span>
            </button>
          )}

          {isPromoted ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>В шине</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                onPromote(item.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#2481cc] active:bg-[#1c6bad] text-white shadow-xs disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>В шину</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
};
