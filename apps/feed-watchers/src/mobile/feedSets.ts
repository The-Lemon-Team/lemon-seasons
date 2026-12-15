import { isCapacitorNative } from '@lemon/mobile-shell';

export interface SavedFeedSet {
  id: string;
  name: string;
  emoji?: string;
  slugs: string[];
  createdAt: string;
  updatedAt?: string;
}

export const WATCHER_PRESET_EMOJIS = [
  '📁',
  '📂',
  '⭐',
  '🔥',
  '💻',
  '🤖',
  '📰',
  '🍿',
  '🎮',
  '⚡',
  '🧠',
  '📌',
  '🔬',
  '🚀',
  '🌍',
  '📡',
] as const;

const SELECTED_WATCHERS_KEY = 'lemon_watchers_mobile_selected_watchers';
const SAVED_SETS_KEY = 'lemon_watchers_mobile_feed_sets';
const ACTIVE_SET_ID_KEY = 'lemon_watchers_active_feed_set_id';
const RECENT_WATCHERS_KEY = 'lemon_watchers_mobile_recent_watchers';
const MAX_RECENT_WATCHERS = 6;

export function normalizeSlugList(slugs: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of slugs) {
    const s = typeof raw === 'string' ? raw.trim() : '';
    if (s && !seen.has(s)) {
      seen.add(s);
      result.push(s);
    }
  }
  return result;
}

export function sameSlugSet(a: readonly string[], b: readonly string[]): boolean {
  const normA = normalizeSlugList(a);
  const normB = normalizeSlugList(b);
  if (normA.length !== normB.length) return false;
  const setA = new Set(normA);
  for (const item of normB) {
    if (!setA.has(item)) return false;
  }
  return true;
}

export function createFeedSetItem(input: {
  name: string;
  emoji?: string;
  slugs: readonly string[];
}): SavedFeedSet | null {
  const cleanName = input.name.trim();
  const normalized = normalizeSlugList(input.slugs);
  if (!cleanName || normalized.length === 0) return null;
  const now = new Date().toISOString();
  return {
    id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    emoji: (input.emoji || '📁').trim() || '📁',
    slugs: normalized,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateFeedSetItem(
  set: SavedFeedSet,
  patch: { name?: string; emoji?: string; slugs?: readonly string[] }
): SavedFeedSet {
  const nextSlugs = patch.slugs !== undefined ? normalizeSlugList(patch.slugs) : set.slugs;
  const nextName = patch.name !== undefined ? patch.name.trim() || set.name : set.name;
  const nextEmoji =
    patch.emoji !== undefined ? patch.emoji.trim() || set.emoji || '📁' : set.emoji || '📁';
  return {
    ...set,
    name: nextName,
    emoji: nextEmoji,
    slugs: nextSlugs.length > 0 ? nextSlugs : set.slugs,
    updatedAt: new Date().toISOString(),
  };
}

function parseSavedSets(raw: string | null): SavedFeedSet[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedFeedSet =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Array.isArray(item.slugs) &&
          item.slugs.length > 0
      )
      .map((item) => ({
        ...item,
        name: item.name.trim(),
        emoji: typeof item.emoji === 'string' && item.emoji.trim() ? item.emoji.trim() : '📁',
        slugs: normalizeSlugList(item.slugs),
        updatedAt: item.updatedAt || item.createdAt,
      }))
      .filter((item) => item.name.length > 0 && item.slugs.length > 0);
  } catch {
    return [];
  }
}

async function mirrorToNativePreferences(key: string, value: string | null): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    if (value === null) {
      await Preferences.remove({ key });
    } else {
      await Preferences.set({ key, value });
    }
  } catch {
    // Graceful no-op when Preferences plugin is unavailable
  }
}

export function loadSelectedWatchers(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SELECTED_WATCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeSlugList(parsed) : [];
  } catch {
    return [];
  }
}

export function saveSelectedWatchers(slugs: readonly string[]): void {
  const normalized = normalizeSlugList(slugs);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SELECTED_WATCHERS_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
  }
  void mirrorToNativePreferences(SELECTED_WATCHERS_KEY, JSON.stringify(normalized));
}

export function loadSavedFeedSets(): SavedFeedSet[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseSavedSets(localStorage.getItem(SAVED_SETS_KEY));
  } catch {
    return [];
  }
}

export function saveSavedFeedSets(sets: readonly SavedFeedSet[]): void {
  const serialized = JSON.stringify(sets);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SAVED_SETS_KEY, serialized);
    } catch {
      // ignore storage errors
    }
  }
  void mirrorToNativePreferences(SAVED_SETS_KEY, serialized);
}

export async function hydrateSavedFeedSetsFromNative(): Promise<SavedFeedSet[] | null> {
  if (!isCapacitorNative()) return null;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key: SAVED_SETS_KEY });
    if (!value) return null;
    const parsed = parseSavedSets(value);
    if (parsed.length > 0 && typeof window !== 'undefined') {
      try {
        localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(parsed));
      } catch {
        // ignore
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadActiveFeedSetId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_SET_ID_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveActiveFeedSetId(id: string | null): void {
  if (typeof window !== 'undefined') {
    try {
      if (id) localStorage.setItem(ACTIVE_SET_ID_KEY, id);
      else localStorage.removeItem(ACTIVE_SET_ID_KEY);
    } catch {
      // ignore
    }
  }
  void mirrorToNativePreferences(ACTIVE_SET_ID_KEY, id);
}

export function loadRecentWatchers(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_WATCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeSlugList(parsed).slice(0, MAX_RECENT_WATCHERS) : [];
  } catch {
    return [];
  }
}

export function recordRecentWatchers(current: readonly string[], added: readonly string[]): string[] {
  const merged = normalizeSlugList([...added, ...current]).slice(0, MAX_RECENT_WATCHERS);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(RECENT_WATCHERS_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage errors
    }
  }
  return merged;
}

export function findMatchingFeedSet(
  selectedSlugs: readonly string[],
  sets: readonly SavedFeedSet[]
): SavedFeedSet | undefined {
  if (selectedSlugs.length === 0) return undefined;
  return sets.find((s) => sameSlugSet(s.slugs, selectedSlugs));
}
