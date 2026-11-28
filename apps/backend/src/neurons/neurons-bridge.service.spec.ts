import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CoreCombinatorClient } from '@lemon/core-combinator-sdk';
import { NeuronsBridgeService } from './neurons-bridge.service';

describe('NeuronsBridgeService (Project Shards & ltree)', () => {
  const mockPrisma: any = {
    stream: { count: vi.fn().mockResolvedValue(13) },
    feed: { count: vi.fn().mockResolvedValue(68) },
    note: { count: vi.fn().mockResolvedValue(5785) },
    noteImage: { count: vi.fn().mockResolvedValue(37) },
  };
  const mockTopology: any = { getCurrentRevision: () => 104 };
  const mockSse: any = { getSubscriberStats: () => ({ activeSubscribers: 2 }) };

  let ensuredDefs: any[] = [];
  let emittedChronicle: Array<{ flowId: string; event: any }> = [];

  beforeEach(() => {
    ensuredDefs = [];
    emittedChronicle = [];
  });

  it('resolves dedicated shard via forProject, registers valid seasons.* ltree paths, and emits chronicle telemetry', async () => {
    const service = new NeuronsBridgeService(mockPrisma, mockTopology, mockSse);

    const fakeResolution = {
      projectSlug: 'lemon-seasons',
      mode: 'dedicated-shard' as const,
      apiBaseUrl: 'http://192.168.1.100:4327/api',
      shard: { shardId: 'shard-lemon-seasons-01', tier: 'dedicated' },
      resolvedAt: new Date().toISOString(),
    };

    const fakeClient = {
      baseUrl: fakeResolution.apiBaseUrl,
      shardResolution: fakeResolution,
      neurons: {
        ensureCompositeNeuron: vi.fn(async (def: any) => {
          ensuredDefs.push(def);
          return {
            neuron: { id: `fld-${ensuredDefs.length}`, name: def.name, path: def.path },
            flows: {
              context: { id: `ctx-${ensuredDefs.length}` },
              observer: { id: `obs-${ensuredDefs.length}` },
            },
          };
        }),
      },
      chronicle: {
        emit: vi.fn(async (flowId: string, event: any) => {
          emittedChronicle.push({ flowId, event });
          return { id: 'ev-1' };
        }),
      },
    } as unknown as CoreCombinatorClient;

    let capturedOpts: any;
    service.setClientResolver(async (opts) => {
      capturedOpts = opts;
      return fakeClient;
    });

    const syncResult = await service.ensureCompositeNeurons();
    expect(capturedOpts.projectSlug).toBe('lemon-seasons');
    expect(syncResult.synced).toBe(true);
    expect(syncResult.combinatorUrl).toBe('http://192.168.1.100:4327/api');
    expect(syncResult.shardMode).toBe('dedicated-shard');
    expect(syncResult.shardId).toBe('shard-lemon-seasons-01');

    const paths = ensuredDefs.map((d) => d.path);
    expect(paths).toEqual(['seasons.db_gateway', 'seasons.topology', 'seasons.ingest', 'seasons.media']);
    for (const p of paths) {
      expect(p).toMatch(/^[a-z0-9_]+(\.[a-z0-9_]+)*$/);
    }

    await service.handleTopologyMutation();
    expect(emittedChronicle.length).toBe(1);
    expect(emittedChronicle[0].event.eventType).toBe('TOPOLOGY_DB_MUTATION');
    expect(emittedChronicle[0].event.source).toBe('lemon-seasons-backend');

    const status = await service.getGatewayStatus();
    expect(status.combinator.url).toBe('http://192.168.1.100:4327/api');
    expect(status.combinator.shardMode).toBe('dedicated-shard');
    expect(status.combinator.shardId).toBe('shard-lemon-seasons-01');
    expect(status.combinator.synced).toBe(true);
    expect(status.combinator.neurons).toHaveLength(4);
  });
});
