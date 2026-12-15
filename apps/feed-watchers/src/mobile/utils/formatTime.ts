export function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 0) return 'скоро';
  if (diffSec < 60) return 'только что';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} мин`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ч`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} д`;
  return new Date(ts).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
  });
}

export function formatDateTime(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '—';
  return new Date(ts).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
