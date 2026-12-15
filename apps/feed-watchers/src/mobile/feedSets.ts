export interface SavedFeedSet {
  id: string;
  name: string;
  slugs: string[];
  createdAt: string;
}

const SELECTED_WATCHERS_KEY = 'lemon_watchers_mobile_selected_watchers';
const SAVED_SETS_KEY = 'lemon_watchers_mobile_feed_sets';
const RECENT_WATCHERS_KEY = 'lemon_watchers_mobile_recent_watchers';
const MAX_RECENT_WATCHERS = 6;

export function normalizeSlugList(slugs: string[]): string[] {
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

export function sameSlugSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  for (const item of b) {
    if (!setA.has(item)) return false;
  }
  return true;
}

export function loadSelectedWatchers(): string[] {
  try {
    const raw = localStorage.getItem(SELECTED_WATCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeSlugList(parsed) : [];
  } catch {
    return [];
  }
}

export function saveSelectedWatchers(slugs: string[]): void {
  try {
    localStorage.setItem(SELECTED_WATCHERS_KEY, JSON.stringify(normalizeSlugList(slugs)));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedFeedSets(): SavedFeedSet[] {
  try {
    const raw = localStorage.getItem(SAVED_SETS_KEY);
    if (!raw) return [];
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
        slugs: normalizeSlugList(item.slugs),
      }));
  } catch {
    return [];
  }
}

export function saveSavedFeedSets(sets: SavedFeedSet[]): void {
  try {
    localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(sets));
  } catch {
    // ignore storage errors
  }
}

export function loadRecentWatchers(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_WATCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeSlugList(parsed).slice(0, MAX_RECENT_WATCHERS) : [];
  } catch {
    return [];
  }
}

export function recordRecentWatchers(current: string[], added: string[]): string[] {
  const merged = normalizeSlugList([...added, ...current]).slice(0, MAX_RECENT_WATCHERS);
  try {
    localStorage.setItem(RECENT_WATCHERS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
  return merged;
}

export function findMatchingFeedSet(
  selectedSlugs: string[],
  sets: SavedFeedSet[]
): SavedFeedSet | undefined {
  if (selectedSlugs.length === 0) return undefined;
  return sets.find((s) => sameSlugSet(s.slugs, selectedSlugs));
}
