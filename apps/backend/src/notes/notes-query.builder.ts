import { Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RequestUser } from '../auth/auth.types';
import { getCandidateSlugVariants } from '@lenta/shared';
import { PrismaService } from '../prisma/prisma.service';
import { QueryNotesDto } from './dto/query-notes.dto';
import { StreamsService } from '../streams/streams.service';
import {
  STREAM_SOURCE_SLUGS,
  LEGACY_FEED_SLUG_ALIASES,
} from './constants/notes-stream-slugs.constant';
import { buildDateFilterConditions } from './helpers/notes-query-date.helper';
import {
  buildHashtagsCondition,
  buildFoldersCondition,
  buildSearchCondition,
  buildNotesOrderBy,
} from './helpers/notes-query-clauses.helper';
import { buildDynamicStreamConditions } from './helpers/notes-stream-criteria.helper';

// Re-export constants for full backward compatibility
export { STREAM_SOURCE_SLUGS, LEGACY_FEED_SLUG_ALIASES };

@Injectable()
export class NotesQueryBuilder {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly streamsService?: StreamsService,
  ) {}

  private buildFeedCondition(targetFeed: {
    id: string;
    slug?: string;
    folderPaths: string[];
    hashtags: string[];
  }): Prisma.NoteWhereInput {
    const hasFolders = targetFeed.folderPaths && targetFeed.folderPaths.length > 0;
    const hasHashtags = targetFeed.hashtags && targetFeed.hashtags.length > 0;

    const orClauses: Prisma.NoteWhereInput[] = [
      { feedId: targetFeed.id },
      { publicFeedId: targetFeed.id },
    ];
    if (targetFeed.slug) {
      orClauses.push({ feed: { slug: { startsWith: targetFeed.slug }, deletedAt: null } });
      const candidateSlugs = getCandidateSlugVariants(targetFeed.slug).filter((s) => s !== targetFeed.slug);
      for (const variant of candidateSlugs) {
        orClauses.push({ feed: { slug: { startsWith: variant, mode: 'insensitive' as const }, deletedAt: null } });
        orClauses.push({ publicFeed: { slug: { startsWith: variant, mode: 'insensitive' as const }, deletedAt: null } });
      }
    }
    if (hasFolders) {
      orClauses.push(
        ...targetFeed.folderPaths.map((fp) => ({
          folderPath: { startsWith: fp, mode: 'insensitive' as const },
        })),
      );
    }
    if (hasHashtags) {
      const cleanTags = targetFeed.hashtags.map((h) => h.replace(/^#/, '').toLowerCase());
      orClauses.push({
        hashtags: {
          some: {
            name: { in: cleanTags },
            deletedAt: null,
          },
        },
      });
    }
    return { OR: orClauses };
  }

  /**
   * Constructs the strongly-typed Prisma.NoteWhereInput condition from the HTTP query parameters.
   * Supports multi-account isolation: authenticated non-admin users & AI agents see public notes,
   * their own private notes (`ownerUserId`), and notes/feeds explicitly shared via `NoteShare`/`FeedShare`.
   */
  async buildWhereClause(
    query: QueryNotesDto,
    isAdmin = false,
    viewer?: RequestUser | null,
  ): Promise<Prisma.NoteWhereInput> {
    const {
      feedId,
      feedSlug,
      feedSlugs,
      publicFeedId,
      publicFeedSlug,
      appMode,
      privacy,
      containerId,
      containers,
      type,
      userId,
      ownerUserId,
      publics,
    } = query;

    const andConditions: Prisma.NoteWhereInput[] = [{ deletedAt: null }];
    const viewerId = viewer?.id;
    const isAuthenticatedNonAdmin = Boolean(
      !isAdmin && viewerId && viewer?.role && viewer.role !== 'guest',
    );
    const now = new Date();

    const accountReadableClause = (uid: string): Prisma.NoteWhereInput => ({
      OR: [
        { privacy: 'public', status: 'PUBLISHED' },
        { privacy: 'private', ownerUserId: uid },
        {
          shares: {
            some: {
              granteeUserId: uid,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
          },
        },
        {
          feed: {
            shares: {
              some: {
                granteeUserId: uid,
              },
            },
          },
        },
      ],
    });

    const ownOrSharedPrivateClause = (uid: string): Prisma.NoteWhereInput => ({
      OR: [
        { privacy: 'private', ownerUserId: uid },
        {
          shares: {
            some: {
              granteeUserId: uid,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
          },
        },
        {
          feed: {
            shares: {
              some: {
                granteeUserId: uid,
              },
            },
          },
        },
      ],
    });

    // Privacy & Staging / Public / Multi-Account contour gating:
    if (appMode === 'staging') {
      andConditions.push({ privacy: 'public' });
      andConditions.push({ status: { not: 'PUBLISHED' } });
    } else if (appMode === 'public') {
      andConditions.push({ privacy: 'public' });
      andConditions.push({ status: 'PUBLISHED' });
    } else if (appMode === 'dev' && isAdmin) {
      if (privacy && privacy !== 'all') {
        andConditions.push({ privacy });
      }
    } else if (isAuthenticatedNonAdmin && viewerId) {
      if (privacy === 'public') {
        andConditions.push({ privacy: 'public' });
        andConditions.push({ status: 'PUBLISHED' });
      } else if (privacy === 'private') {
        andConditions.push(ownOrSharedPrivateClause(viewerId));
      } else {
        andConditions.push(accountReadableClause(viewerId));
      }
    } else if (!isAdmin) {
      andConditions.push({ privacy: 'public' });
      andConditions.push({ status: 'PUBLISHED' });
    } else if (privacy && privacy !== 'all') {
      andConditions.push({ privacy });
    }

    if (ownerUserId) {
      if (isAdmin || ownerUserId === viewerId) {
        andConditions.push({ ownerUserId });
      } else {
        andConditions.push({
          ownerUserId,
          OR: [
            { privacy: 'public', status: 'PUBLISHED' },
            ...(viewerId
              ? [
                  {
                    shares: {
                      some: {
                        granteeUserId: viewerId,
                        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                      },
                    },
                  },
                ]
              : []),
          ],
        });
      }
    }

    // Public feeds filtering
    const publicClauses: Prisma.NoteWhereInput[] = [];
    if (publicFeedId) {
      publicClauses.push({ publicFeedId });
    } else if (publicFeedSlug) {
      publicClauses.push({
        publicFeed: { slug: publicFeedSlug, deletedAt: null },
      });
    }

    if (publics) {
      const parsedPublics = publics
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parsedPublics.length > 0) {
        publicClauses.push({
          OR: [
            { publicFeedId: { in: parsedPublics } },
            { publicFeed: { slug: { in: parsedPublics }, deletedAt: null } },
          ],
        });
      }
    }

    if (publicClauses.length > 0) {
      if (publicClauses.length === 1) {
        andConditions.push(publicClauses[0]);
      } else {
        andConditions.push({ OR: publicClauses });
      }
    }

    // Feed filtering
    if (feedId) {
      const targetFeed = await this.prisma.feed.findUnique({
        where: { id: feedId },
        select: { id: true, folderPaths: true, hashtags: true },
      });
      if (targetFeed) {
        andConditions.push(this.buildFeedCondition(targetFeed));
      } else {
        andConditions.push({ feedId });
      }
    } else if (feedSlug) {
      let targetFeed = await this.prisma.feed.findFirst({
        where: { slug: feedSlug, deletedAt: null },
        select: { id: true, slug: true, folderPaths: true, hashtags: true },
      });
      if (!targetFeed) {
        const candidateSlugs = getCandidateSlugVariants(feedSlug);
        const aliasSlugs = LEGACY_FEED_SLUG_ALIASES[feedSlug];
        const allFallbackSlugs = Array.from(new Set([...(aliasSlugs || []), ...candidateSlugs]));
        targetFeed = await this.prisma.feed.findFirst({
          where: { slug: { in: allFallbackSlugs }, deletedAt: null },
          select: { id: true, slug: true, folderPaths: true, hashtags: true },
        });
      }
      if (targetFeed) {
        andConditions.push(this.buildFeedCondition(targetFeed));
      } else {
        const matchingSlugs = LEGACY_FEED_SLUG_ALIASES[feedSlug];
        if (matchingSlugs) {
          andConditions.push({ feed: { slug: { in: matchingSlugs }, deletedAt: null } });
        } else {
          andConditions.push({ feed: { slug: feedSlug, deletedAt: null } });
        }
      }
    } else if (feedSlugs && feedSlugs.trim().length > 0) {
      const requestedSlugs = Array.from(
        new Set(
          feedSlugs
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s && s !== 'all' && s !== 'general'),
        ),
      );

      if (requestedSlugs.length > 0) {
        const candidatePool = Array.from(
          new Set(
            requestedSlugs.flatMap((slug) => [
              slug,
              ...getCandidateSlugVariants(slug),
              ...(LEGACY_FEED_SLUG_ALIASES[slug] || []),
            ]),
          ),
        );

        const matchedFeeds =
          typeof this.prisma.feed.findMany === 'function'
            ? await this.prisma.feed.findMany({
                where: { slug: { in: candidatePool }, deletedAt: null },
                select: { id: true, slug: true, folderPaths: true, hashtags: true },
              })
            : [];

        const perFeedClauses: Prisma.NoteWhereInput[] = [];
        const matchedFeedIds = new Set<string>();

        for (const reqSlug of requestedSlugs) {
          const variants = new Set(
            [reqSlug, ...getCandidateSlugVariants(reqSlug), ...(LEGACY_FEED_SLUG_ALIASES[reqSlug] || [])].map(
              (v) => v.toLowerCase(),
            ),
          );
          const dbMatches = matchedFeeds.filter(
            (f) => f.slug && variants.has(f.slug.toLowerCase()),
          );

          if (dbMatches.length > 0) {
            for (const f of dbMatches) {
              if (!matchedFeedIds.has(f.id)) {
                matchedFeedIds.add(f.id);
                perFeedClauses.push(this.buildFeedCondition(f));
              }
            }
          } else {
            const matchingAliases = LEGACY_FEED_SLUG_ALIASES[reqSlug];
            if (matchingAliases) {
              perFeedClauses.push({ feed: { slug: { in: matchingAliases }, deletedAt: null } });
            } else {
              perFeedClauses.push({ feed: { slug: reqSlug, deletedAt: null } });
            }
          }
        }

        if (perFeedClauses.length === 1) {
          andConditions.push(perFeedClauses[0]);
        } else if (perFeedClauses.length > 1) {
          andConditions.push({ OR: perFeedClauses });
        }
      }
    } else if (query.streamSource && query.streamSource !== 'all') {
      if (query.streamSource === 'private_feeds') {
        if (query.privacy === 'all') {
          andConditions.push({
            OR: [
              { privacy: 'private' },
              { feed: { privacy: 'private', deletedAt: null } },
              { publicFeed: { privacy: 'private', deletedAt: null } },
            ],
          });
        } else if (query.privacy === 'public') {
          andConditions.push({
            privacy: 'public',
            OR: [
              { feed: { privacy: 'private', deletedAt: null } },
              { publicFeed: { privacy: 'private', deletedAt: null } },
            ],
          });
        } else {
          andConditions.push({ privacy: 'private' });
        }
      } else {
        let matchedDynamic = false;
        if (this.streamsService) {
          const dynamicCriteria = await this.streamsService.resolveCriteriaForStream(query.streamSource);
          if (dynamicCriteria) {
            matchedDynamic = true;
            andConditions.push(...buildDynamicStreamConditions(dynamicCriteria, query.privacy));
          }
        }

        if (!matchedDynamic) {
          const streamSlugs = STREAM_SOURCE_SLUGS[query.streamSource];
          if (streamSlugs && streamSlugs.length > 0) {
            andConditions.push({
              OR: [
                { feed: { slug: { in: streamSlugs }, deletedAt: null } },
                { publicFeed: { slug: { in: streamSlugs }, deletedAt: null } },
              ],
            });
          }
        }
      }
    }

    // Type & Status
    if (type) {
      andConditions.push({ type });
    }
    if (query.status && !appMode) {
      if (
        query.status === 'staging' ||
        query.status === 'NOT_PUBLISHED' ||
        query.status === '!PUBLISHED'
      ) {
        andConditions.push({ status: { not: 'PUBLISHED' } });
      } else {
        andConditions.push({ status: query.status as any });
      }
    }

    // Author / Curator
    const authorFilter = query.author || query.curator;
    if (authorFilter) {
      andConditions.push({
        OR: [
          { author: { equals: authorFilter, mode: 'insensitive' } },
          { author: { contains: authorFilter, mode: 'insensitive' } },
        ],
      });
    }

    // Container scope filter
    if (containerId) {
      andConditions.push({ containerId });
    } else if (containers) {
      const containerList = containers
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (containerList.length > 0) {
        andConditions.push({ containerId: { in: containerList } });
      }
    }

    // Hashtags & tags conditions
    andConditions.push(...buildHashtagsCondition(query));

    // Folders conditions
    andConditions.push(...buildFoldersCondition(query));

    // Multi-tenancy & Container Privacy Filter
    if (userId !== 'usr-admin-999') {
      andConditions.push({
        OR: [
          { containerId: null },
          { container: { visibility: 'public' } },
          ...(userId ? [{ container: { ownerUserId: userId } }] : []),
        ],
      });
    }

    // Text search filter
    const searchCondition = buildSearchCondition(query.search);
    if (searchCondition) {
      andConditions.push(searchCondition);
    }

    // Time window & date bounds conditions
    andConditions.push(...buildDateFilterConditions(query));

    return {
      AND: andConditions,
    };
  }

  buildOrderBy(query: QueryNotesDto): Prisma.NoteOrderByWithRelationInput[] {
    return buildNotesOrderBy(query);
  }
}
