import { Module } from '@nestjs/common';
import { NotesService } from './notes.service';
import { NotesController } from './notes.controller';
import { StorageModule } from '../storage/storage.module';
import { HashtagsModule } from '../hashtags/hashtags.module';
import { FoldersModule } from '../folders/folders.module';
import { AiQuickAddService } from './ai-quick-add.service';
import { NotesIngestService } from './notes-ingest.service';
import { NotesLinksService } from './notes-links.service';
import { NotesMediaService } from './notes-media.service';
import { NotesShareService } from './notes-share.service';
import { NotesCacheService } from './notes-cache.service';
import { NotesQueryBuilder } from './notes-query.builder';
import { NotesTopsService } from './notes-tops.service';
import { SerperImageSearchService } from './services/serper-image-search.service';
import { LinkMetadataService } from './services/link-metadata.service';
import { KeysModule } from '../keys/keys.module';
import { StreamsModule } from '../streams/streams.module';

@Module({
  imports: [StorageModule, HashtagsModule, FoldersModule, KeysModule, StreamsModule],
  controllers: [NotesController],
  providers: [
    NotesService,
    AiQuickAddService,
    NotesIngestService,
    NotesLinksService,
    NotesMediaService,
    NotesShareService,
    NotesCacheService,
    NotesQueryBuilder,
    NotesTopsService,
    SerperImageSearchService,
    LinkMetadataService,
  ],
  exports: [
    NotesService,
    AiQuickAddService,
    NotesIngestService,
    NotesLinksService,
    NotesMediaService,
    NotesShareService,
    NotesCacheService,
    NotesQueryBuilder,
    NotesTopsService,
    SerperImageSearchService,
    LinkMetadataService,
  ],
})
export class NotesModule {}

