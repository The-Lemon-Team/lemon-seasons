import { WatchersApiClient } from '@lenta/seasons-neurons';

export type NetworkMode = 'lan' | 'tailscale';

export interface NetworkPreset {
  mode: NetworkMode;
  shortLabel: string;
  label: string;
  description: string;
  defaultUrl: string;
}

export const NETWORK_PRESETS: Record<NetworkMode, NetworkPreset> = {
  lan: {
    mode: 'lan',
    shortLabel: 'LAN',
    label: 'LAN (Домашняя сеть)',
    description: 'Прямое подключение по локальной Wi-Fi сети',
    defaultUrl: 'http://192.168.1.100:3070',
  },
  tailscale: {
    mode: 'tailscale',
    shortLabel: 'Tailscale',
    label: 'Tailscale VPN',
    description: 'Защищённый туннель вне дома через Tailscale',
    defaultUrl: 'http://100.72.50.18:3070',
  },
};

const ENV_MODE_KEY = 'lemon_watchers_mobile_env';
const CUSTOM_URLS_KEY = 'lemon_watchers_mobile_custom_urls';

export type CustomUrlsMap = Partial<Record<NetworkMode, string>>;

export function normalizeApiUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function loadNetworkMode(): NetworkMode {
  try {
    const saved = localStorage.getItem(ENV_MODE_KEY);
    if (saved === 'lan' || saved === 'tailscale') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'lan';
}

export function saveNetworkMode(mode: NetworkMode): void {
  try {
    localStorage.setItem(ENV_MODE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function loadCustomUrls(): CustomUrlsMap {
  try {
    const raw = localStorage.getItem(CUSTOM_URLS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CustomUrlsMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCustomUrls(urls: CustomUrlsMap): void {
  try {
    localStorage.setItem(CUSTOM_URLS_KEY, JSON.stringify(urls));
  } catch {
    // ignore storage errors
  }
}

export function resolveApiBaseUrl(mode: NetworkMode, customUrls: CustomUrlsMap): string {
  const custom = customUrls[mode];
  if (typeof custom === 'string' && custom.trim().length > 0) {
    return normalizeApiUrl(custom);
  }
  return NETWORK_PRESETS[mode].defaultUrl;
}

export function createWatchersApiClient(baseUrl: string): WatchersApiClient {
  return new WatchersApiClient({ baseUrl: normalizeApiUrl(baseUrl) });
}

export interface EndpointProbeResult {
  mode: NetworkMode;
  url: string;
  ok: boolean;
  latencyMs: number | null;
  foldersCount?: number;
  error?: string;
}

export async function probeWatchersEndpoint(
  mode: NetworkMode,
  url: string,
  timeoutMs = 4500
): Promise<EndpointProbeResult> {
  const normalized = normalizeApiUrl(url);
  const startedAt = performance.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${normalized}/api/v1/folders`, {
      method: 'GET',
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - startedAt);
    if (!res.ok) {
      return {
        mode,
        url: normalized,
        ok: false,
        latencyMs,
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { items?: unknown[]; total?: number };
    return {
      mode,
      url: normalized,
      ok: true,
      latencyMs,
      foldersCount: data.total ?? data.items?.length ?? 0,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Таймаут подключения'
          : err.message
        : 'Нет ответа';
    return {
      mode,
      url: normalized,
      ok: false,
      latencyMs: null,
      error: message,
    };
  } finally {
    window.clearTimeout(timer);
  }
}
