import { WatchersApiClient } from '@lenta/seasons-neurons';
import {
  buildStandardLemonPresets,
  createNetworkEnvManager,
  normalizeApiUrl as sharedNormalizeApiUrl,
  type CustomUrlsMap as SharedCustomUrlsMap,
  type LemonNetworkMode,
  type NetworkPreset as SharedNetworkPreset,
} from '@lemon/mobile-shell';

export type NetworkMode = LemonNetworkMode;
export type NetworkPreset = SharedNetworkPreset;
export type CustomUrlsMap = SharedCustomUrlsMap;

export const NETWORK_PRESETS: Record<NetworkMode, NetworkPreset> = buildStandardLemonPresets({
  port: 3070,
  serviceLabel: 'lemon-watchers',
});

const networkManager = createNetworkEnvManager({
  storagePrefix: 'lemon_watchers_mobile',
  modeStorageKey: 'lemon_watchers_mobile_env',
  customUrlsStorageKey: 'lemon_watchers_mobile_custom_urls',
  presets: NETWORK_PRESETS,
  healthPath: '/api/v1/folders',
});

export function normalizeApiUrl(url: string): string {
  return sharedNormalizeApiUrl(url);
}

export function loadNetworkMode(): NetworkMode {
  return networkManager.loadMode();
}

export function saveNetworkMode(mode: NetworkMode): void {
  networkManager.saveMode(mode);
}

export function loadCustomUrls(): CustomUrlsMap {
  return networkManager.loadCustomUrls();
}

export function saveCustomUrls(urls: CustomUrlsMap): void {
  networkManager.saveCustomUrls(urls);
}

export function resolveApiBaseUrl(mode: NetworkMode, customUrls: CustomUrlsMap): string {
  return networkManager.resolveBaseUrl(mode, customUrls);
}

export const autoSelectReachableWatchersMode = networkManager.autoSelectReachableMode;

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
