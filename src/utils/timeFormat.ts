export function formatCountdown(airingAtSeconds: number, nowMs: number = Date.now()): string {
  const diffSec = Math.floor(airingAtSeconds - nowMs / 1000);
  if (diffSec <= 0) return 'Airing now';

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);

  if (days > 0) return `in ${days}d ${hours}h`;
  if (hours > 0) return `in ${hours}h ${minutes}m`;
  return `in ${Math.max(1, minutes)}m`;
}

export function formatTimeAgo(airingAtSeconds: number, nowMs: number = Date.now()): string {
  const diffSec = Math.floor(nowMs / 1000 - airingAtSeconds);
  if (diffSec < 60) return 'Just aired';

  const minutes = Math.floor(diffSec / 60);
  const hours = Math.floor(diffSec / 3600);
  const days = Math.floor(diffSec / 86400);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  return `${minutes}m ago`;
}

export function formatLocalAirTime(airingAtSeconds: number): string {
  const date = new Date(airingAtSeconds * 1000);
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatFuzzyDate(d?: {
  year?: number | null;
  month?: number | null;
  day?: number | null;
}): string | null {
  if (!d || !d.year) return null;
  if (!d.month) return String(d.year);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = monthNames[d.month - 1] || '';
  if (!d.day) return `${month} ${d.year}`;
  return `${month} ${d.day}, ${d.year}`;
}

export function normalizeAniListStatus(status?: string | null): 'Airing' | 'Completed' | 'Upcoming' | string {
  if (!status) return 'Completed';
  switch (status) {
    case 'RELEASING':
      return 'Airing';
    case 'NOT_YET_RELEASED':
      return 'Upcoming';
    case 'FINISHED':
      return 'Completed';
    case 'HIATUS':
      return 'Hiatus';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status;
  }
}
