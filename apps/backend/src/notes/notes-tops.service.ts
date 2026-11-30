import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotesCacheService } from './notes-cache.service';

export type TopsLikeWindow = 'all' | '24h' | '7d' | '30d';

export interface AddNoteLikeInput {
  actorId: string;
  weight?: number;
  noteText?: string;
}

@Injectable()
export class NotesTopsService {
  private readonly logger = new Logger(NotesTopsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notesCacheService: NotesCacheService,
  ) {}

  async ensureTopsSchema(): Promise<void> {
    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "NoteLikeEvent" (
          "id" TEXT PRIMARY KEY,
          "noteId" TEXT NOT NULL REFERENCES "Note"("id") ON DELETE CASCADE,
          "actorId" TEXT NOT NULL,
          "weight" INTEGER NOT NULL DEFAULT 1,
          "noteText" TEXT,
          "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS "NoteLikeEvent_noteId_createdAt_idx"
          ON "NoteLikeEvent" ("noteId", "createdAt" DESC);
        CREATE INDEX IF NOT EXISTS "NoteLikeEvent_actorId_createdAt_idx"
          ON "NoteLikeEvent" ("actorId", "createdAt" DESC);
      `);
    } catch (err: any) {
      this.logger.warn(`Tops schema init skipped: ${err?.message || err}`);
    }
  }

  /**
   * Snapshots the previous state of a Note into NoteVersion when Tops/Living Record
   * revision tracking is enabled or explicitly requested via `createVersion`.
   */
  async snapshotVersionIfNeeded(
    current: {
      id: string;
      title: string;
      description?: string | null;
      rawContent?: string | null;
      author?: string | null;
      version?: number | null;
      metadata?: any;
    },
    patch: {
      title?: string;
      description?: string;
      rawContent?: string;
      metadata?: any;
      createVersion?: boolean;
      commitMessage?: string;
      author?: string;
    },
  ): Promise<boolean> {
    const trackEnabled = Boolean(
      patch.createVersion ||
        patch.metadata?.tops?.trackRevisions ||
        current.metadata?.tops?.trackRevisions,
    );
    if (!trackEnabled || !this.prisma.noteVersion?.create) {
      return false;
    }

    const prevBody = current.rawContent ?? current.description ?? '';
    const nextBody = patch.rawContent ?? patch.description;
    const prevTops = JSON.stringify(current.metadata?.tops ?? null);
    const nextTops =
      patch.metadata !== undefined ? JSON.stringify(patch.metadata?.tops ?? null) : prevTops;

    const changed =
      Boolean(patch.createVersion) ||
      (patch.title !== undefined && patch.title !== current.title) ||
      (nextBody !== undefined && nextBody !== prevBody) ||
      nextTops !== prevTops;

    if (!changed) {
      return false;
    }

    const versionContent = JSON.stringify({
      title: current.title,
      content: prevBody,
      author: current.author || null,
      tops: current.metadata?.tops ?? null,
    });

    await this.prisma.noteVersion.create({
      data: {
        noteId: current.id,
        version: current.version || 1,
        content: versionContent,
        authorName: current.author || patch.author || 'Master',
        commitMessage:
          patch.commitMessage ||
          patch.metadata?.tops?.commitMessage ||
          `Tops snapshot v${current.version || 1}`,
      },
    });

    return true;
  }

  async listVersions(noteId: string) {
    const note = await this.prisma.note.findUnique({
      where: { id: noteId },
      select: { id: true, version: true, deletedAt: true },
    });
    if (!note || note.deletedAt) {
      throw new NotFoundException(`Note with ID '${noteId}' not found`);
    }

    const versions = await this.prisma.noteVersion.findMany({
      where: { noteId },
      orderBy: [{ version: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      noteId,
      currentVersion: note.version,
      items: versions.map((v) => {
        let parsed: Record<string, any> | null = null;
        try {
          parsed = JSON.parse(v.content);
        } catch {
          parsed = null;
        }
        return {
          ...v,
          snapshot: parsed,
        };
      }),
    };
  }

  async addLike(noteId: string, input: AddNoteLikeInput) {
    const note = await this.prisma.note.findUnique({
      where: { id: noteId },
      select: { id: true, deletedAt: true, metadata: true },
    });
    if (!note || note.deletedAt) {
      throw new NotFoundException(`Note with ID '${noteId}' not found`);
    }

    const actorId = (input.actorId || 'actor-master').trim();
    const weight = Number.isFinite(Number(input.weight))
      ? Math.max(1, Math.min(100, Math.round(Number(input.weight))))
      : 1;
    const id = crypto.randomUUID();
    const now = new Date();

    await this.prisma.$executeRawUnsafe(
      `INSERT INTO "NoteLikeEvent" ("id", "noteId", "actorId", "weight", "noteText", "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      id,
      noteId,
      actorId,
      weight,
      input.noteText?.trim() || null,
      now,
    );

    const summary = await this.recomputeNoteLikesMetadata(noteId, note.metadata);
    return {
      like: {
        id,
        noteId,
        actorId,
        weight,
        noteText: input.noteText?.trim() || null,
        createdAt: now.toISOString(),
      },
      ...summary,
    };
  }

  async listLikes(noteId: string, window: TopsLikeWindow = 'all') {
    const note = await this.prisma.note.findUnique({
      where: { id: noteId },
      select: { id: true, deletedAt: true, resonanceScore: true },
    });
    if (!note || note.deletedAt) {
      throw new NotFoundException(`Note with ID '${noteId}' not found`);
    }

    const since = this.resolveWindowStart(window);
    const rows = since
      ? await this.prisma.$queryRawUnsafe<any[]>(
          `SELECT "id", "noteId", "actorId", "weight", "noteText", "createdAt"
           FROM "NoteLikeEvent"
           WHERE "noteId" = $1 AND "createdAt" >= $2
           ORDER BY "createdAt" DESC`,
          noteId,
          since,
        )
      : await this.prisma.$queryRawUnsafe<any[]>(
          `SELECT "id", "noteId", "actorId", "weight", "noteText", "createdAt"
           FROM "NoteLikeEvent"
           WHERE "noteId" = $1
           ORDER BY "createdAt" DESC`,
          noteId,
        );

    const patrons = this.aggregatePatrons(rows);
    const totalWeight = rows.reduce((sum, r) => sum + Number(r.weight || 1), 0);

    return {
      noteId,
      window,
      totalLikes: totalWeight,
      eventsCount: rows.length,
      patrons,
      items: rows,
    };
  }

  async removeLike(noteId: string, likeId: string) {
    const note = await this.prisma.note.findUnique({
      where: { id: noteId },
      select: { id: true, deletedAt: true, metadata: true },
    });
    if (!note || note.deletedAt) {
      throw new NotFoundException(`Note with ID '${noteId}' not found`);
    }

    await this.prisma.$executeRawUnsafe(
      `DELETE FROM "NoteLikeEvent" WHERE "id" = $1 AND "noteId" = $2`,
      likeId,
      noteId,
    );

    const summary = await this.recomputeNoteLikesMetadata(noteId, note.metadata);
    return {
      deleted: true,
      likeId,
      ...summary,
    };
  }

  private async recomputeNoteLikesMetadata(noteId: string, currentMetadata: any) {
    const rows = await this.prisma.$queryRawUnsafe<any[]>(
      `SELECT "actorId", "weight", "createdAt"
       FROM "NoteLikeEvent"
       WHERE "noteId" = $1
       ORDER BY "createdAt" DESC`,
      noteId,
    );

    const now = Date.now();
    const day7 = now - 7 * 86_400_000;
    const day30 = now - 30 * 86_400_000;
    let total = 0;
    let likes7d = 0;
    let likes30d = 0;

    for (const r of rows) {
      const w = Number(r.weight || 1);
      const ts = new Date(r.createdAt).getTime();
      total += w;
      if (ts >= day7) likes7d += w;
      if (ts >= day30) likes30d += w;
    }

    const patrons = this.aggregatePatrons(rows);
    const prevMeta = (currentMetadata && typeof currentMetadata === 'object' ? currentMetadata : {}) as Record<
      string,
      any
    >;
    const prevTops = (prevMeta.tops && typeof prevMeta.tops === 'object' ? prevMeta.tops : {}) as Record<string, any>;

    const nextMeta = {
      ...prevMeta,
      tops: {
        ...prevTops,
        likesTotal: total,
        likes7d,
        likes30d,
        topPatrons: patrons.slice(0, 6),
        lastLikedAt: rows[0]?.createdAt ? new Date(rows[0].createdAt).toISOString() : null,
      },
    };

    await this.prisma.note.update({
      where: { id: noteId },
      data: {
        resonanceScore: total,
        metadata: nextMeta,
      },
    });
    this.notesCacheService.invalidateAll();

    return {
      resonanceScore: total,
      likesCount: total,
      likes7d,
      likes30d,
      patrons,
    };
  }

  private aggregatePatrons(rows: Array<{ actorId: string; weight?: number }>) {
    const map = new Map<string, number>();
    for (const r of rows) {
      const id = String(r.actorId || 'unknown');
      map.set(id, (map.get(id) || 0) + Number(r.weight || 1));
    }
    return Array.from(map.entries())
      .map(([actorId, count]) => ({ actorId, count }))
      .sort((a, b) => b.count - a.count);
  }

  private resolveWindowStart(window: TopsLikeWindow): Date | null {
    const now = Date.now();
    if (window === '24h') return new Date(now - 86_400_000);
    if (window === '7d') return new Date(now - 7 * 86_400_000);
    if (window === '30d') return new Date(now - 30 * 86_400_000);
    return null;
  }
}
