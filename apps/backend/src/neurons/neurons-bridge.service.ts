import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CoreCombinatorClient, ResolvedProjectShard } from '@lemon/core-combinator-sdk';
import { PrismaService } from '../prisma/prisma.service';
import { TopologyService } from '../topology/topology.service';
import { EventsSseService } from '../events/events-sse.service';
import { NotePublishedEvent } from '../events';

export interface CombinatorNeuronSummary {
  key: 'dbGateway' | 'topology' | 'ingest' | 'media';
  path: string;
  folderId: string;
  observerFlowId?: string;
  contextFlowId?: string;
}

export type CombinatorClientResolver = (options: {
  projectSlug: string;
  projectariumUrl: string;
  fallbackBaseUrl: string;
}) => Promise<CoreCombinatorClient>;

@Injectable()
export class NeuronsBridgeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NeuronsBridgeService.name);
  public readonly projectSlug: string;
  public readonly projectariumUrl: string;
  public readonly fallbackCombinatorUrl: string;
  public readonly mediaHubUrl: string;

  private initTimer: NodeJS.Timeout | null = null;
  private combinatorClient: CoreCombinatorClient | null = null;
  private shardResolution?: ResolvedProjectShard;
  private resolvedCombinatorUrl: string;
  private combinatorSynced = false;
  private registeredNeurons: Record<string, CombinatorNeuronSummary> = {};
  private clientResolver: CombinatorClientResolver = (opts) => CoreCombinatorClient.forProject(opts);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly topologyService?: TopologyService,
    @Optional() private readonly eventsSseService?: EventsSseService,
  ) {
    this.projectSlug = (process.env.LEMON_SHARD_PROJECT_SLUG || 'lemon-seasons')
      .trim()
      .toLowerCase();
    this.fallbackCombinatorUrl = (
      process.env.LEMON_CORE_COMBINATOR_URL || 'http://127.0.0.1:3000/api'
    ).replace(/\/+$/, '');
    this.projectariumUrl = (
      process.env.LEMON_PROJECTARIUM_URL || this.fallbackCombinatorUrl
    ).replace(/\/+$/, '');
    this.resolvedCombinatorUrl = this.fallbackCombinatorUrl;
    this.mediaHubUrl = (process.env.LEMON_MEDIA_HUB_URL || 'http://127.0.0.1:3005').replace(
      /\/+$/,
      '',
    );
  }

  get combinatorUrl(): string {
    return this.resolvedCombinatorUrl;
  }

  /** Allows tests to override shard resolution cleanly without breaking Nest DI. */
  setClientResolver(resolver: CombinatorClientResolver): void {
    this.clientResolver = resolver;
    this.combinatorClient = null;
  }

  onModuleInit(): void {
    // Defer Core Combinator registration until HTTP server is listening
    this.initTimer = setTimeout(() => {
      void this.ensureCompositeNeurons();
    }, 2000);
    this.initTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.initTimer) {
      clearTimeout(this.initTimer);
      this.initTimer = null;
    }
  }

  private async resolveClient(forceRefresh = false): Promise<CoreCombinatorClient> {
    if (this.combinatorClient && !forceRefresh) {
      return this.combinatorClient;
    }

    const client = await this.clientResolver({
      projectSlug: this.projectSlug,
      projectariumUrl: this.projectariumUrl,
      fallbackBaseUrl: this.fallbackCombinatorUrl,
    });
    this.combinatorClient = client;
    this.shardResolution = client.shardResolution;
    this.resolvedCombinatorUrl = client.baseUrl;
    return client;
  }

  /**
   * Idempotently registers Lemon Seasons composite neurons on the resolved Project Shard
   * (`seasons.*` valid ltree paths via `CoreCombinatorClient.forProject('lemon-seasons')`).
   */
  async ensureCompositeNeurons(): Promise<{
    synced: boolean;
    combinatorUrl: string;
    projectSlug: string;
    shardMode: string;
    shardId: string | null;
    neurons: CombinatorNeuronSummary[];
    error?: string;
  }> {
    try {
      const client = await this.resolveClient(true);

      const definitions = [
        {
          key: 'dbGateway' as const,
          def: {
            name: 'Seasons PostgreSQL Gateway',
            path: 'seasons.db_gateway',
            flows: {
              context: {
                name: 'Seasons DB Gateway Context',
                config: {
                  service: 'lemon-seasons-backend',
                  storage: 'postgresql+prisma',
                  endpoints: [
                    '/api/v1/topology',
                    '/api/v1/streams/:slug/notes',
                    '/api/v1/feeds/:slug/notes',
                    '/api/v1/notes/ingest',
                    '/api/v1/events/stream',
                  ],
                },
              },
              observer: { name: 'Seasons DB Mutation Telemetry' },
            },
          },
        },
        {
          key: 'topology' as const,
          def: {
            name: 'Seasons Topology & Streams',
            path: 'seasons.topology',
            flows: {
              context: {
                name: 'Seasons Topology Context',
                config: { capabilities: ['streams', 'feeds', 'dateBuckets', 'sse-patches'] },
              },
              timer: { name: 'Seasons Topology Heartbeat', intervalSeconds: 30 },
              observer: { name: 'Seasons Topology Telemetry' },
            },
          },
        },
        {
          key: 'ingest' as const,
          def: {
            name: 'Seasons Note Ingest Flow',
            path: 'seasons.ingest',
            flows: {
              context: {
                name: 'Seasons Ingest Context',
                config: { pipeline: 'ingest -> postgres-upsert -> topology-diff -> sse' },
              },
              batch: {
                name: 'Seasons Ingest Batch',
                maxBatchSize: 15,
                maxWaitSeconds: 30,
                idleTimeoutSeconds: 5,
                deduplicationKey: 'externalId',
              },
              mutex: {
                name: 'Seasons Ingest Mutex',
                isExclusive: false,
                onConflict: 'queue' as const,
                leaseTimeoutSeconds: 90,
              },
              observer: { name: 'Seasons Ingest Telemetry' },
            },
          },
        },
        {
          key: 'media' as const,
          def: {
            name: 'Seasons Note Media Bridge',
            path: 'seasons.media',
            flows: {
              context: {
                name: 'Seasons Media Hub Bridge Context',
                config: {
                  mediaHubUrl: this.mediaHubUrl,
                  pipeline: 'media-hub -> note-image-attach -> sse',
                },
              },
              observer: { name: 'Seasons Media Telemetry' },
            },
          },
        },
      ];

      for (const item of definitions) {
        const instance = await client.neurons.ensureCompositeNeuron(item.def);
        this.registeredNeurons[item.key] = {
          key: item.key,
          path: instance.neuron.path,
          folderId: instance.neuron.id,
          observerFlowId: instance.flows.observer?.id,
          contextFlowId: instance.flows.context?.id,
        };
      }

      this.combinatorSynced = true;
      this.logger.log(
        `🧠 Synced ${Object.keys(this.registeredNeurons).length} Lemon Seasons composite neurons (${this.projectSlug} -> ${this.shardResolution?.mode || 'shared-logical'} @ ${this.resolvedCombinatorUrl})`,
      );
      return {
        synced: true,
        combinatorUrl: this.resolvedCombinatorUrl,
        projectSlug: this.projectSlug,
        shardMode: this.shardResolution?.mode || 'shared-logical',
        shardId: (this.shardResolution?.shard?.shardId as string) || null,
        neurons: Object.values(this.registeredNeurons),
      };
    } catch (error) {
      this.combinatorSynced = false;
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.debug(`Core Combinator sync deferred (${this.resolvedCombinatorUrl}): ${msg}`);
      return {
        synced: false,
        combinatorUrl: this.resolvedCombinatorUrl,
        projectSlug: this.projectSlug,
        shardMode: this.shardResolution?.mode || 'shared-logical',
        shardId: (this.shardResolution?.shard?.shardId as string) || null,
        neurons: Object.values(this.registeredNeurons),
        error: msg,
      };
    }
  }

  @OnEvent('note.published')
  async handleNotePublished(event: NotePublishedEvent): Promise<void> {
    await this.emitTelemetry('dbGateway', event.isNew ? 'DB_NOTE_CREATED' : 'DB_NOTE_UPDATED', {
      noteId: event.noteId,
      title: event.title,
      feedId: event.feedId,
      status: event.status,
      hasImages: Array.isArray(event.payload?.images) && event.payload.images.length > 0,
    });
  }

  @OnEvent('note.deleted')
  async handleNoteDeleted(payload: any): Promise<void> {
    await this.emitTelemetry('dbGateway', 'DB_NOTE_DELETED', {
      noteId: payload?.noteId || payload?.id,
    });
  }

  @OnEvent('feed.created')
  @OnEvent('feed.updated')
  @OnEvent('stream.created')
  @OnEvent('stream.updated')
  async handleTopologyMutation(): Promise<void> {
    await this.emitTelemetry('topology', 'TOPOLOGY_DB_MUTATION', {
      revision: this.topologyService?.getCurrentRevision() ?? 1,
    });
  }

  async getGatewayStatus() {
    let dbConnected = false;
    let counts = { streams: 0, feeds: 0, notes: 0, noteImages: 0 };

    try {
      const [streams, feeds, notes, noteImages] = await Promise.all([
        this.prisma.stream.count({ where: { deletedAt: null } }),
        this.prisma.feed.count({ where: { deletedAt: null } }),
        this.prisma.note.count({ where: { deletedAt: null } }),
        this.prisma.noteImage.count(),
      ]);
      dbConnected = true;
      counts = { streams, feeds, notes, noteImages };
    } catch {
      dbConnected = false;
    }

    let mediaHubConnected = false;
    try {
      const res = await fetch(`${this.mediaHubUrl}/api/health`, {
        signal: AbortSignal.timeout(2500),
      });
      mediaHubConnected = res.ok;
    } catch {
      mediaHubConnected = false;
    }

    return {
      service: 'lemon-seasons-backend',
      database: {
        connected: dbConnected,
        provider: 'postgresql',
        counts,
      },
      topology: {
        revision: this.topologyService?.getCurrentRevision() ?? 1,
      },
      sse: this.eventsSseService?.getSubscriberStats() ?? { activeSubscribers: 0 },
      combinator: {
        url: this.resolvedCombinatorUrl,
        projectariumUrl: this.projectariumUrl,
        projectSlug: this.projectSlug,
        shardMode: this.shardResolution?.mode || 'shared-logical',
        shardId: (this.shardResolution?.shard?.shardId as string) || null,
        synced: this.combinatorSynced,
        neurons: Object.values(this.registeredNeurons),
      },
      mediaHub: {
        url: this.mediaHubUrl,
        connected: mediaHubConnected,
      },
    };
  }

  private async emitTelemetry(
    channel: CombinatorNeuronSummary['key'],
    eventType: string,
    payload: Record<string, any>,
  ): Promise<void> {
    const neuron = this.registeredNeurons[channel];
    const flowId = neuron?.observerFlowId || neuron?.contextFlowId;
    if (!flowId) return;

    try {
      const client = await this.resolveClient();
      await client.chronicle.emit(flowId, {
        eventType,
        source: 'lemon-seasons-backend',
        payload,
      });
    } catch {
      // Best-effort telemetry: never block database mutations
    }
  }
}
