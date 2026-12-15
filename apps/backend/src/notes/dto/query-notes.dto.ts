import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsBoolean, IsDateString, IsNumber, Min, Max } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { NoteType } from './create-note.dto';

export class QueryNotesDto {
  @ApiPropertyOptional({ description: 'Filter by Feed ID' })
  @IsString()
  @IsOptional()
  feedId?: string;

  @ApiPropertyOptional({ description: 'Filter by Feed Slug' })
  @IsString()
  @IsOptional()
  feedSlug?: string;

  @ApiPropertyOptional({ description: 'Filter by multiple Feed Slugs (comma-separated)' })
  @IsString()
  @IsOptional()
  feedSlugs?: string;

  @ApiPropertyOptional({ description: 'Filter by Target Public Feed ID' })
  @IsString()
  @IsOptional()
  publicFeedId?: string;

  @ApiPropertyOptional({ description: 'Filter by Target Public Feed Slug' })
  @IsString()
  @IsOptional()
  publicFeedSlug?: string;

  @ApiPropertyOptional({ description: 'Filter by multiple Public Feed IDs or Slugs (comma-separated)' })
  @IsString()
  @IsOptional()
  publics?: string;

  @ApiPropertyOptional({ description: 'Filter by environment mode (dev | staging | public)' })
  @IsString()
  @IsOptional()
  appMode?: string;

  @ApiPropertyOptional({ description: 'Filter by stream source (all, entertainment, it-dev, holidays, seasons)' })
  @IsString()
  @IsOptional()
  streamSource?: string;

  @ApiPropertyOptional({ description: 'Filter by note privacy contour (private | public | all)' })
  @IsString()
  @IsOptional()
  privacy?: string;

  @ApiPropertyOptional({ description: 'Filter by Container ID' })
  @IsString()
  @IsOptional()
  containerId?: string;

  @ApiPropertyOptional({ description: 'Filter by multiple Container IDs (comma-separated)' })
  @IsString()
  @IsOptional()
  containers?: string;

  @ApiPropertyOptional({ description: 'Filter by user ID for privacy isolation & access control' })
  @IsString()
  @IsOptional()
  userId?: string;

  @ApiPropertyOptional({ description: 'Filter by owning User / Agent account ID' })
  @IsString()
  @IsOptional()
  ownerUserId?: string;

  @ApiPropertyOptional({ enum: NoteType, description: 'Filter by NoteType' })
  @IsEnum(NoteType)
  @IsOptional()
  type?: NoteType;

  @ApiPropertyOptional({ description: 'Filter by publication status (DRAFT, SCHEDULED, PUBLISHED, ARCHIVED)' })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by Author or Persona name / ID' })
  @IsString()
  @IsOptional()
  author?: string;

  @ApiPropertyOptional({ description: 'Filter by Parent Note ID (reply thread / child synthesis)' })
  @IsString()
  @IsOptional()
  parentNoteId?: string;

  @ApiPropertyOptional({ description: 'Filter by NoteOrigin provenance (DIRECT_API, NEURON_PARTY, CODING_AGENT, GDRIVE_SPARK, etc.)' })
  @IsString()
  @IsOptional()
  origin?: string;

  @ApiPropertyOptional({ description: 'Filter by Curator (legacy fallback)' })
  @IsString()
  @IsOptional()
  curator?: string;

  @ApiPropertyOptional({ description: 'Filter notes with startDate on or after this ISO date' })
  @IsDateString()
  @IsOptional()
  startDateFrom?: string;

  @ApiPropertyOptional({ description: 'Filter notes with startDate on or before this ISO date' })
  @IsDateString()
  @IsOptional()
  startDateTo?: string;

  @ApiPropertyOptional({ description: 'Filter notes with endDate on or after this ISO date' })
  @IsDateString()
  @IsOptional()
  endDateFrom?: string;

  @ApiPropertyOptional({ description: 'Filter notes with endDate on or before this ISO date' })
  @IsDateString()
  @IsOptional()
  endDateTo?: string;

  @ApiPropertyOptional({ description: 'Time slice window start date (handles PERIOD overlaps)' })
  @IsDateString()
  @IsOptional()
  queryStart?: string;

  @ApiPropertyOptional({ description: 'Time slice window end date (handles PERIOD overlaps)' })
  @IsDateString()
  @IsOptional()
  queryEnd?: string;

  @ApiPropertyOptional({ description: 'Time slice overlap window start date' })
  @IsDateString()
  @IsOptional()
  overlapStart?: string;

  @ApiPropertyOptional({ description: 'Time slice overlap window end date' })
  @IsDateString()
  @IsOptional()
  overlapEnd?: string;

  @ApiPropertyOptional({ description: 'Filter by exact TaxonomyNode ID' })
  @IsString()
  @IsOptional()
  tagId?: string;

  @ApiPropertyOptional({ description: 'Filter by TaxonomyNode Ltree path prefix' })
  @IsString()
  @IsOptional()
  tagPath?: string;

  @ApiPropertyOptional({ description: 'Filter by hashtag name (e.g. "keynote" or "#keynote")' })
  @IsString()
  @IsOptional()
  hashtag?: string;

  @ApiPropertyOptional({ description: 'Filter by multiple hashtag names (comma-separated, e.g. "ai,llm")' })
  @IsString()
  @IsOptional()
  hashtags?: string;

  @ApiPropertyOptional({ description: 'Filter by exact Hashtag UUID' })
  @IsString()
  @IsOptional()
  hashtagId?: string;

  @ApiPropertyOptional({ description: 'Filter by exact folder path (e.g. "News/Tech")' })
  @IsString()
  @IsOptional()
  folder?: string;

  @ApiPropertyOptional({ description: 'Filter by note physical folder path (e.g. "Spark/AI")' })
  @IsString()
  @IsOptional()
  folderPath?: string;

  @ApiPropertyOptional({ description: 'Filter by exact Folder UUID' })
  @IsString()
  @IsOptional()
  folderId?: string;

  @ApiPropertyOptional({ description: 'Filter by folder path prefix including subfolders (e.g. "News")' })
  @IsString()
  @IsOptional()
  folderPrefix?: string;

  @ApiPropertyOptional({ description: 'Filter only notes without any folder assigned' })
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  @IsOptional()
  unfiled?: boolean;

  @ApiPropertyOptional({ description: 'Text search across title and description' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ description: 'Include soft-deleted notes' })
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  @IsOptional()
  includeDeleted?: boolean;

  @ApiPropertyOptional({ description: 'Number of records to return (1-500)', default: 50, maximum: 500, minimum: 1 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(500)
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({ description: 'Offset pagination start', default: 0, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  offset?: number;

  @ApiPropertyOptional({
    description: 'Sort field: startDate, type, folder, title, resonanceScore, updatedAt',
    enum: ['startDate', 'type', 'folder', 'title', 'resonanceScore', 'updatedAt'],
  })
  @IsString()
  @IsOptional()
  sortBy?: 'startDate' | 'type' | 'folder' | 'title' | 'resonanceScore' | 'updatedAt';

  @ApiPropertyOptional({
    description: 'Sort order: asc or desc',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsString()
  @IsOptional()
  sortOrder?: 'asc' | 'desc';
}
