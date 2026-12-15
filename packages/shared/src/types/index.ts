import { NoteType, NoteStatus, ConflictStrategy } from '../constants';

export { NoteStatus } from '../constants';

export interface Feed {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  icon?: string | null;
  color?: string | null;
  privacy?: 'public' | 'private';
  folderPaths?: string[];
  hashtags?: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  _count?: {
    notes: number;
  };
  notes?: Note[];
}

export type StreamPrivacy = 'public' | 'private';

export interface StreamChildSummary {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  privacy: StreamPrivacy;
  feedIds?: string[];
  childStreamIds?: string[];
  tags?: string[];
  folderPaths?: string[];
}

export interface StreamTab {
  id: string;
  streamId: string;
  feedId?: string | null;
  feed?: Feed | null;
  targetStreamId?: string | null;
  targetStream?: StreamChildSummary | null;
  type: string;
  targetSlug?: string | null;
  customTitle?: string | null;
  customIcon?: string | null;
  badge?: string | null;
  order: number;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StreamFeedItem extends Feed {
  customTitle?: string | null;
  customIcon?: string | null;
  badge?: string | null;
  tabId?: string;
  tabOrder?: number;
}

export interface StreamChildItem extends StreamChildSummary {
  customTitle?: string | null;
  customIcon?: string | null;
  badge?: string | null;
  tabId?: string;
  tabOrder?: number;
  _count?: {
    notes?: number;
    feeds?: number;
    childStreams?: number;
  };
}

export interface Stream {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  icon?: string | null;
  color?: string | null;
  badge?: string | null;
  privacy: StreamPrivacy;
  order: number;
  isBuiltin: boolean;
  feedIds: string[];
  childStreamIds?: string[];
  tags: string[];
  folderPaths: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  feeds?: StreamFeedItem[];
  childStreams?: StreamChildItem[];
  tabs?: StreamTab[];
  _count?: {
    notes?: number;
    feeds?: number;
    childStreams?: number;
  };
}

export interface CreateStreamPayload {
  slug?: string;
  title: string;
  description?: string;
  icon?: string;
  color?: string;
  badge?: string;
  privacy?: StreamPrivacy;
  order?: number;
  isBuiltin?: boolean;
  feedIds?: string[];
  childStreamIds?: string[];
  tags?: string[];
  folderPaths?: string[];
}

export interface UpdateStreamPayload {
  slug?: string;
  title?: string;
  description?: string;
  icon?: string;
  color?: string;
  badge?: string;
  privacy?: StreamPrivacy;
  order?: number;
  isBuiltin?: boolean;
  feedIds?: string[];
  childStreamIds?: string[];
  tags?: string[];
  folderPaths?: string[];
}

export type FeedPrivacy = 'public' | 'private';
export type NotePrivacy = 'private' | 'public';
export type FolderPrivacy = 'private' | 'public';
export type FolderScope = 'external' | 'internal';

export interface Folder {
  id: string;
  name: string;
  path: string;
  icon: string | null;
  color: string | null;
  privacy?: FolderPrivacy;
  containerId?: string | null;
  scope?: FolderScope;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  _count?: {
    noteFolders: number;
  };
}

export interface FolderTreeNode {
  id: string;
  name: string;
  path: string;
  icon: string | null;
  color: string | null;
  privacy?: FolderPrivacy;
  containerId?: string | null;
  scope?: FolderScope;
  notesCount: number;
  directNotesCount: number;
  updatedAt: string;
  deletedAt: string | null;
  children: FolderTreeNode[];
}

export interface NoteFolder {
  id: string;
  noteId: string;
  folderId: string;
  isPrimary: boolean;
  order: number;
  folder?: Folder;
}

export interface FolderInputItem {
  path: string;
  isPrimary?: boolean;
  order?: number;
}

export interface TaxonomyNode {
  id: string;
  name: string;
  path: string;
  icon: string | null;
  updatedAt: string;
  deletedAt: string | null;
  _count?: {
    notes: number;
  };
}

export interface TaxonomyTreeNode {
  id: string;
  name: string;
  path: string;
  icon: string | null;
  notesCount: number;
  updatedAt: string;
  deletedAt: string | null;
  children: TaxonomyTreeNode[];
}

export interface Hashtag {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  _count?: {
    notes: number;
  };
}

export interface NoteImage {
  id: string;
  noteId: string;
  url: string;
  thumbnailUrl?: string | null;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  caption?: string | null;
  alt?: string | null;
  isMain: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface WebImageResult {
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  source: string;
  domain: string;
  link: string;
  width?: number;
  height?: number;
  position?: number;
}

export interface ExternalImageItem {
  url: string;
  caption?: string;
  alt?: string;
  isMain?: boolean;
}

export interface PendingPosterItem {
  id: string;
  url: string;
  thumbnailUrl: string;
  title: string;
  isMain: boolean;
  width?: number;
  height?: number;
  source?: string;
  file?: File;
}

export interface NoteLink {
  id: string;
  noteId: string;
  url: string;
  title?: string | null;
  isSource: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteLinkInput {
  url: string;
  title?: string;
  isSource?: boolean;
  order?: number;
}

export interface UpdateNoteLinkInput {
  url?: string;
  title?: string;
  isSource?: boolean;
  order?: number;
}

export interface Note {
  id: string;
  feedId?: string | null;
  feed?: Feed;
  publicFeedId?: string | null;
  publicFeed?: Feed | null;
  privacy?: NotePrivacy;
  containerId?: string | null;
  status?: NoteStatus;
  publishAt?: string | null;
  folderPath?: string | null;
  filePath?: string | null;
  title: string;
  description: string | null;
  type: NoteType;
  startDate: string;
  endDate: string | null;
  sourceLink: string | null;
  sourceType?: string | null;
  externalId?: string | null;
  rawContent?: string | null;
  summary?: string | null;
  metadata?: Record<string, any> | null;
  processingStatus?: string | null;
  icon?: string | null;
  tags?: TaxonomyNode[];
  hashtags?: Hashtag[];
  folders?: NoteFolder[];
  images?: NoteImage[];
  links?: NoteLink[];
  author?: string | null;
  /** @deprecated Use author */
  curator?: string | null;
  parentNoteId?: string | null;
  parentNote?: Note | null;
  childNotes?: Note[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type ProcessingStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface IngestionFile {
  id: string;
  filePath: string;
  fileName: string;
  fileHash: string;
  fileSize?: number | null;
  mtime: string;
  status: ProcessingStatus;
  errorMessage?: string | null;
  noteId?: string | null;
  note?: {
    id: string;
    title: string;
    type: NoteType;
    startDate: string;
    processingStatus?: ProcessingStatus | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface QueryNotesParams {
  appMode?: AppRuntimeMode;
  streamSource?: string;
  feedId?: string;
  feedSlug?: string;
  feedSlugs?: string | string[];
  publicFeedId?: string;
  publicFeedSlug?: string;
  privacy?: NotePrivacy | 'all';
  status?: NoteStatus | string;
  type?: NoteType;
  startDateFrom?: string;
  startDateTo?: string;
  endDateFrom?: string;
  endDateTo?: string;
  queryStart?: string;
  queryEnd?: string;
  overlapStart?: string;
  overlapEnd?: string;
  tagId?: string;
  tagPath?: string;
  hashtag?: string;
  hashtagId?: string;
  folder?: string;
  folderId?: string;
  folderPrefix?: string;
  unfiled?: boolean;
  search?: string;
  includeDeleted?: boolean;
  containerId?: string;
  containers?: string[] | string;
  userId?: string;
  author?: string;
  /** @deprecated Use author */
  curator?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'startDate' | 'type' | 'folder' | 'title';
  sortOrder?: 'asc' | 'desc';
}

export interface NotesResponse {
  total: number;
  limit: number;
  offset: number;
  items: Note[];
}

export interface CreateNoteInput {
  feedId?: string | null;
  containerId?: string | null;
  status?: NoteStatus;
  publishAt?: string | null;
  folderPath?: string | null;
  title: string;
  description?: string;
  type: NoteType;
  startDate: string;
  endDate?: string | null;
  sourceLink?: string;
  icon?: string;
  author?: string;
  /** @deprecated Use author */
  curator?: string;
  parentNoteId?: string;
  tagIds?: string[];
  hashtags?: string[];
  folders?: (string | FolderInputItem)[];
  folder?: string;
  folderIds?: string[];
  links?: CreateNoteLinkInput[];
  publicFeedId?: string | null;
  privacy?: NotePrivacy;
  summary?: string | null;
  metadata?: Record<string, any> | null;
  suggestFolder?: boolean;
}

export interface UpdateNoteInput {
  title?: string;
  description?: string;
  type?: NoteType;
  status?: NoteStatus;
  publishAt?: string | null;
  folderPath?: string | null;
  startDate?: string;
  endDate?: string | null;
  sourceLink?: string;
  icon?: string;
  feedId?: string | null;
  containerId?: string | null;
  author?: string | null;
  /** @deprecated Use author */
  curator?: string | null;
  parentNoteId?: string | null;
  tagIds?: string[];
  hashtags?: string[];
  folders?: (string | FolderInputItem)[];
  folder?: string;
  folderIds?: string[];
  links?: CreateNoteLinkInput[];
  publicFeedId?: string | null;
  privacy?: NotePrivacy;
  summary?: string | null;
  metadata?: Record<string, any> | null;
}

export interface CreateFeedInput {
  title: string;
  description?: string;
  slug?: string;
  icon?: string;
  color?: string;
  privacy?: FeedPrivacy;
  folderPaths?: string[];
  hashtags?: string[];
}

export interface UpdateFeedInput {
  title?: string;
  description?: string;
  slug?: string;
  icon?: string;
  color?: string;
  privacy?: FeedPrivacy;
  folderPaths?: string[];
  hashtags?: string[];
}

// ==========================================
// WORKSPACES & TRACKS & PINNED NOTES
// ==========================================

export type PinStatus = 'ACTIVE' | 'NEEDS_ATTENTION' | 'REVIEWED' | 'ARCHIVED';

export interface WorkspaceTrack {
  id: string;
  workspaceId: string;
  title: string;
  color?: string | null;
  icon?: string | null;
  periodNoteId?: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  _count?: {
    pins: number;
  };
}

export interface WorkspacePin {
  id: string;
  workspaceId: string;
  trackId?: string | null;
  noteId: string;
  isPinned: boolean;
  status: PinStatus;
  comment?: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  note?: Note;
  track?: WorkspaceTrack | null;
}

export interface Workspace {
  id: string;
  title: string;
  slug: string;
  icon?: string | null;
  color?: string | null;
  description?: string | null;
  isDefault: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  tracks?: WorkspaceTrack[];
  pins?: WorkspacePin[];
  _count?: {
    tracks: number;
    pins: number;
  };
}

export interface CreateWorkspaceInput {
  title: string;
  slug?: string;
  icon?: string;
  color?: string;
  description?: string;
  isDefault?: boolean;
  order?: number;
}

export interface UpdateWorkspaceInput {
  title?: string;
  slug?: string;
  icon?: string;
  color?: string;
  description?: string;
  isDefault?: boolean;
  order?: number;
}

export interface CreateTrackInput {
  title: string;
  color?: string;
  icon?: string;
  periodNoteId?: string | null;
  order?: number;
}

export interface UpdateTrackInput {
  title?: string;
  color?: string;
  icon?: string;
  periodNoteId?: string | null;
  order?: number;
}

export interface CreatePinInput {
  noteId: string;
  trackId?: string | null;
  isPinned?: boolean;
  status?: PinStatus;
  comment?: string | null;
  order?: number;
}

export interface UpdatePinInput {
  trackId?: string | null;
  isPinned?: boolean;
  status?: PinStatus;
  comment?: string | null;
  order?: number;
}

export interface ReorderPinItemInput {
  id: string;
  trackId?: string | null;
  order: number;
}

export interface ReorderPinsInput {
  items: ReorderPinItemInput[];
}

export interface BatchLinkNotesInput {
  parentNoteId: string;
  childNoteIds: string[];
}

export interface CreateFolderInput {
  name?: string;
  path: string;
  icon?: string;
  color?: string;
  privacy?: FolderPrivacy;
  containerId?: string | null;
  scope?: FolderScope;
}

export interface UpdateFolderInput {
  name?: string;
  path?: string;
  icon?: string;
  color?: string;
  privacy?: FolderPrivacy;
  containerId?: string | null;
  scope?: FolderScope;
}

export interface CreateTaxonomyInput {
  name: string;
  path: string;
  icon?: string;
}

export interface UpdateTaxonomyInput {
  name?: string;
  path?: string;
  icon?: string;
}

export interface SyncChangesResponse {
  syncedAt: string;
  since: string;
  counts: {
    feeds: number;
    notes: number;
    taxonomy?: number;
    hashtags?: number;
    folders?: number;
  };
  feeds: Feed[];
  notes: Note[];
  taxonomy?: TaxonomyNode[];
  hashtags?: Hashtag[];
  folders?: Folder[];
}

// Frontmatter Structure
export interface LentaFrontmatter {
  lenta_id?: string;
  id?: string; // fallback alias
  title?: string;
  feed?: string;
  type?: NoteType;
  start_date?: string;
  startDate?: string; // fallback alias
  end_date?: string | null;
  endDate?: string | null; // fallback alias
  primary_folder?: string;
  folders?: string[];
  taxonomy?: string[];
  tags?: string[];
  links?: Array<{
    title?: string;
    url: string;
    is_source?: boolean;
    order?: number;
  }>;
  cover_image?: string;
  icon?: string;
  sourceLink?: string;
  source_link?: string;
  author?: string;
  /** @deprecated Use author */
  curator?: string;
  persona?: string;
  assistants?: string[];
  parent_note_id?: string | null;
  related_notes?: string[];
  related_files?: string[];
  updated_at?: string;
  updatedAt?: string;
  deleted?: boolean;
  [key: string]: any;
}

export interface RelatedNoteItem {
  raw: string;
  cleanTitle: string;
  alias?: string;
  resolved: boolean;
  targetNoteId?: string;
  targetTitle?: string;
  targetType?: NoteType | string;
  targetAuthor?: string | null;
  /** @deprecated Use targetAuthor */
  targetCurator?: string | null;
  targetIcon?: string | null;
  targetDate?: string | null;
  isParent?: boolean;
  isVaultDoc?: boolean;
  relation?: string;
  role?: 'parent' | 'podcast' | 'knowledge_graph' | 'related' | string;
}

export interface ParsedMarkdownNote {
  frontmatter: LentaFrontmatter;
  body: string;
  title: string;
  hashtags: string[];
  lentaId?: string;
}

// Sync Ledger Types
export interface SyncLedgerEntry {
  lentaId: string;
  localPath: string;
  lastServerUpdatedAt: string;
  lastLocalModifiedAt: number;
  fieldsHash: {
    title?: string;
    description?: string;
    type?: string;
    startDate?: string;
    endDate?: string | null;
    primaryFolder?: string;
    folders?: string;
    taxonomy?: string;
    tags?: string;
  };
}

export interface SyncLedger {
  lastSyncTimestamp: string | null;
  vaultRootFolder: string;
  entries: Record<string, SyncLedgerEntry>;
}

export interface FileDiffItemDto {
  path: string;
  status: 'new' | 'modified' | 'deleted' | 'conflict';
  clientContent?: string;
  serverContent?: string;
  metadata?: Record<string, any>;
  fieldConflicts?: string[];
}

// Calendar View Types & URL Filter State
export type CalendarViewMode = 'timeline' | 'gantt' | 'month' | 'feeds' | 'obsidian' | 'folders';

export interface CalendarFilterState {
  start: string;
  end: string;
  view: CalendarViewMode;
  feed?: string;
  containers?: string[];
  obsidianFolders?: string[];
  tags: string[];
  hashtags: string[];
  types: NoteType[];
  search: string;
  author?: string;
  /** @deprecated Use author */
  curator?: string;
  privacy?: 'public' | 'private' | 'all';
}

// User & Privacy Access Types
export type UserRole = 'guest' | 'user' | 'admin';

export type KeyProvider = 'obsidian' | 'telegram' | 'github' | 'api' | (string & {});

export interface KeyProviderMeta {
  id: KeyProvider;
  name: string;
  icon: string;
  description: string;
  keyPrefix: string;
  available: boolean;
}

export interface UserKey {
  id: string;
  userId: string;
  name: string;
  provider: KeyProvider;
  key: string;
  createdAt: string;
  lastUsedAt?: string;
  isRevoked?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  keys?: UserKey[];
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export type AppRuntimeMode = 'dev' | 'staging' | 'public';

export type MicrofrontendAuthMessageType =
  | 'LENTA_AUTH_SYNC'
  | 'LENTA_AUTH_REQUEST'
  | 'LENTA_AUTH_LOGOUT'
  | 'LENTA_SET_APP_MODE'
  | 'LENTA_APP_MODE_CHANGED';

export interface MicrofrontendAuthUser {
  id: string;
  role: UserRole;
  name: string;
  email?: string;
}

export interface MicrofrontendAuthSyncPayload {
  token: string | null;
  user: MicrofrontendAuthUser | null;
  userKey?: string | null;
}

export interface MicrofrontendMessage<T = any> {
  type: MicrofrontendAuthMessageType | string;
  payload?: T;
  source?: string;
}

export interface LoginInput {
  email: string;
  password?: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password?: string;
}

export interface PublicFeedPreset {
  id: string;
  title: string;
  slug: string;
  icon: string;
  category: string;
  description: string;
  color: string;
  count?: number;
}

export type ContainerPrivacy = 'private' | 'public';

export type ContainerObserveMode = 'all' | 'filtered' | 'recursive';

export interface BoundFolder {
  id: string;
  path: string;
  name?: string;
  isPrimary?: boolean;
  observeMode: ContainerObserveMode;
  filterTag?: string;
  notesCount?: number;
  status?: 'active' | 'paused';
  privacy?: FolderPrivacy;
  externalFolderId?: string;
  scope?: FolderScope;
}

export interface ContainerSourceConfig {
  mode?: 'daily' | 'common' | 'stream' | 'notebooklm' | (string & {});
  type?: 'daily' | 'common' | 'wiki' | 'api' | 'rss' | 'stream' | 'notebooklm' | (string & {});
  schedule?: string;
  provider?: string;
  endpoint?: string;
  apiUrl?: string;
  syncStrategy?: 'append' | 'replace' | 'merge';
  params?: Record<string, any>;
  lazyLoading?: {
    enabled?: boolean;
    ttlDays?: number;
  };
  defaultFolders?: string[];
  defaultTags?: string[];
}

export interface ContainerAgentConfig {
  enabled?: boolean;
  agentId?: string;
  /** @deprecated Use agentId */
  curatorId?: string;
  name?: string;
  emoji?: string;
  role?: string;
  systemPrompt?: string;
  modelPreference?: string;
}

export interface ContainerFeedProjectionConfig {
  enabled?: boolean;
  feedSlug?: string;
  publicFeedId?: string;
  publicFeedSlug?: string;
  privacy?: NotePrivacy | 'all';
  status?: NoteStatus | string;
  feedTitle?: string;
  targetTab?: string;
  accentColor?: string;
  emoji?: string;
  combineWith?: string[];
}

export interface ContainerConfig {
  id?: string;
  name?: string;
  version?: string;
  metadata?: Record<string, any>;
  source?: ContainerSourceConfig;
  agent?: ContainerAgentConfig;
  feedProjection?: ContainerFeedProjectionConfig;
  [key: string]: any;
}

export interface ObsidianContainer {
  id: string;
  name: string;
  title?: string;
  description?: string;
  vaultPath: string;
  privacy: ContainerPrivacy;
  token: string;
  boundFolders: BoundFolder[];
  notesCount: number;
  createdAt: string;
  lastSyncedAt?: string;
  status: 'connected' | 'idle' | 'syncing' | 'error';
  color?: string;
  config?: ContainerConfig | Record<string, any> | null;
}


export interface PrivateContainer {
  id: string;
  name: string;
  title?: string;
  vaultPath: string;
  isPrivate: boolean;
  token: string;
  createdAt: string;
  lastSyncedAt?: string;
  notesCount: number;
}

// AI Quick Add & Chat Parse Types
export interface ParsedNoteCard {
  tempId: string;
  title: string;
  type: NoteType;
  displayType: string;
  startDate: string;
  endDate?: string | null;
  feedId?: string;
  feedSlug?: string;
  publicFeedId?: string;
  publicFeedSlug?: string;
  privacy?: NotePrivacy | 'all';
  status?: NoteStatus | string;
  feedTitle?: string;
  folder?: string;
  taxonomyPath?: string;
  tagIds?: string[];
  hashtags?: string[];
  icon?: string;
  sourceLink?: string;
  description?: string;
  author?: string;
  /** @deprecated Use author */
  curator?: string;
  selected?: boolean;
}

export interface ParseNotesContext {
  defaultDate?: string;
  defaultFeedId?: string;
  defaultFeedSlug?: string;
  defaultContainerId?: string;
  defaultFolder?: string;
  availableTaxonomy?: string[];
  availableFeeds?: Array<{ id: string; title: string; slug: string }>;
  useExternalAi?: boolean;
  templateId?: string;
}

export interface ParseNotesInput {
  text: string;
  context?: ParseNotesContext;
}

export interface ParseNotesResponse {
  cards: ParsedNoteCard[];
  rawText?: string;
}

export interface BatchCreateNotesInput {
  notes: CreateNoteInput[];
}

export interface BatchCreateNotesResponse {
  createdCount: number;
  notes: Note[];
}

export interface SystemStats {
  notesTotal: number;
  notesByType: Record<string, number>;
  feedsCount: number;
  containersCount: {
    total: number;
    public: number;
    private: number;
  };
  foldersCount: number;
  taxonomyCount: number;
  hashtagsCount: number;
  activeKeysCount: number;
  usersCount: number;
  storage: {
    imagesCount: number;
    totalBytes: number;
  };
  system: {
    status: 'healthy' | 'degraded';
    uptime: number;
    lastActivityAt?: string;
    database: string;
  };
}

// ---------------------------------------------------------------------------
// Chat Architecture Types (Folders, Threads & Persisted Messages)
// ---------------------------------------------------------------------------

export type ChatType = 'TOPIC' | 'ASSISTANT' | 'GROUP' | 'DIRECT';

export type AssistantSkill = 'IMAGE_GEN' | 'NOTEBOOKLM_PODCAST' | 'NOTE_FORMATTER' | 'FEED_MAKER';

/** @deprecated Curators model is obsolete */
export type Curator = Record<string, any>;

export interface Assistant {
  id: string;
  folderId?: string | null;
  name: string;
  skillType: AssistantSkill;
  description?: string | null;
  customPrompt?: string | null;
  config?: any;
  avatar: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  folder?: ChatFolder | null;
}

export interface ChatFolder {
  id: string;
  name: string;
  path: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  order: number;
  parentId?: string | null;
  imageStylePrompt?: string | null;
  contextRules?: string | null;
  parent?: ChatFolder | null;
  children?: ChatFolder[];
  threads?: ChatThread[];
  assistants?: Assistant[];
  _count?: {
    threads?: number;
    assistants?: number;
  };
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface ChatThread {
  id: string;
  title: string;
  type: ChatType;
  folderId?: string | null;
  folder?: ChatFolder | null;
  assistantId?: string | null;
  assistant?: Assistant | null;
  targetAgent?: string | null;
  participantAgents: string[];
  dateScope?: string | null;
  isPinned: boolean;
  isArchived: boolean;
  lastMessageAt?: string | null;
  messages?: ChatMessageRecord[];
  _count?: {
    messages: number;
  };
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface TelegramNewsPreview {
  id: string;
  title: string;
  summary: string;
  rawText?: string;
  imageUrl?: string;
  authorId?: string;
  authorName?: string;
  authorEmoji?: string;
  authorRole?: string;
  sourceName: string;
  sourceUrl?: string;
  tags: string[];
  keyPoints?: string[];
  publishedAt?: string;
  contourBadge?: string;
}

export interface ChatMessageRecord {
  id: string;
  threadId: string;
  sender: string;
  senderType?: string;
  senderName: string;
  senderRole: string;
  avatar?: string | null;
  text: string;
  mediaUrls?: string[];
  messageType?: string;
  metadata?: any;
  sources?: string[];
  groupSummary?: any;
  suggestedCard?: any;
  payload?: any;
  newsPosts?: TelegramNewsPreview[];
  createdAt: string;
}

export interface CreateChatFolderInput {
  name: string;
  path?: string;
  description?: string;
  icon?: string;
  color?: string;
  order?: number;
  parentId?: string;
  imageStylePrompt?: string;
  contextRules?: string;
}

export interface UpdateChatFolderInput {
  name?: string;
  path?: string;
  description?: string;
  icon?: string;
  color?: string;
  order?: number;
  parentId?: string | null;
  imageStylePrompt?: string;
  contextRules?: string;
}

/** @deprecated Curators model is obsolete */
export type CreateCuratorInput = Record<string, any>;

/** @deprecated Curators model is obsolete */
export type UpdateCuratorInput = Record<string, any>;

export interface CreateAssistantInput {
  name: string;
  skillType: AssistantSkill;
  description?: string;
  customPrompt?: string;
  config?: any;
  avatar?: string;
  folderId?: string | null;
}

export interface UpdateAssistantInput {
  name?: string;
  skillType?: AssistantSkill;
  description?: string;
  customPrompt?: string;
  config?: any;
  avatar?: string;
  folderId?: string | null;
}

export interface CreateChatThreadInput {
  title: string;
  type?: ChatType;
  folderId?: string | null;
  assistantId?: string | null;
  targetAgent?: string;
  participantAgents?: string[];
  dateScope?: string;
  isPinned?: boolean;
}

export interface UpdateChatThreadInput {
  title?: string;
  folderId?: string | null;
  assistantId?: string | null;
  targetAgent?: string;
  participantAgents?: string[];
  dateScope?: string | null;
  isPinned?: boolean;
  isArchived?: boolean;
}

export interface SendThreadMessageInput {
  message: string;
  forcedTarget?: string;
  date?: string;
  mediaUrls?: string[];
  payload?: any;
}

// ==========================================
// Distributed Sync, Sessions & Commit Contracts
// ==========================================

export type SyncSessionStatus = 'ACTIVE' | 'COMMITTED' | 'CANCELLED';

export type PendingChangeAction = 'UPSERT' | 'DELETE' | 'INSERT';

export type PendingChangeEntityType =
  | 'NOTE'
  | 'CHAT_THREAD'
  | 'CHAT_MESSAGE'
  | 'LINK'
  | 'FOLDER'
  | 'TAG';

export interface PendingChange {
  id: string;
  sessionId: string;
  entityType: PendingChangeEntityType;
  entityId: string;
  action: PendingChangeAction;
  payload: any;
  createdAt: string;
}

export interface SyncSession {
  id: string;
  title: string;
  deviceId: string;
  author: string;
  status: SyncSessionStatus;
  startedAt: string;
  closedAt?: string | null;
  summary?: string | null;
  changes?: PendingChange[];
  commit?: SyncCommit | null;
  _count?: {
    changes: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface SyncCommit {
  id: string;
  parentCommitIds: string[];
  deviceId: string;
  author: string;
  sessionId?: string | null;
  session?: SyncSession | null;
  summary?: string | null;
  entitiesCount: number;
  payloadJson: CommitPackage;
  isPushed: boolean;
  pushedAt?: string | null;
  createdAt: string;
}

export interface CommitPackage {
  commitId: string;
  parentCommitIds: string[];
  deviceId: string;
  author: string;
  timestamp: string; // ISO 8601
  session: {
    sessionId: string;
    title: string;
    summary?: string;
  };
  changes: {
    notes?: Array<{
      action: 'UPSERT' | 'DELETE';
      id: string;
      version: number;
      data?: Partial<Note>;
    }>;
    chatThreads?: Array<{
      action: 'UPSERT' | 'DELETE';
      id: string;
      data?: Partial<ChatThread>;
    }>;
    chatMessages?: Array<{
      action: 'INSERT';
      id: string;
      threadId: string;
      sender: string;
      senderName: string;
      senderRole: string;
      avatar?: string | null;
      text: string;
      createdAt: string;
      sources?: string[];
    }>;
    links?: Array<{
      action: 'INSERT' | 'DELETE';
      id: string;
      url: string;
      title?: string | null;
      noteId?: string;
    }>;
    folders?: Array<{
      action: 'UPSERT' | 'DELETE';
      id: string;
      path: string;
      name: string;
    }>;
  };
}

export interface DeviceRef {
  deviceId: string;
  deviceName?: string;
  headCommitId: string;
  updatedAt: string;
}

export interface GDriveAuthStatus {
  authenticated: boolean;
  userEmail?: string | null;
  tokenExpiry?: string | null;
}

export interface SyncStatusResponse {
  deviceId: string;
  activeSession: SyncSession | null;
  lastCommit?: {
    id: string;
    createdAt: string;
    entitiesCount: number;
    summary?: string | null;
    isPushed: boolean;
  } | null;
  lastSyncAt?: string | null;
  pendingChangesCount: number;
  gdrive: {
    connected: boolean;
    userEmail?: string | null;
    remoteHeadCommitId?: string | null;
    unpushedCommitsCount: number;
  };
}

export interface StartSessionInput {
  title?: string;
  author?: string;
  deviceId?: string;
}

export interface CommitSessionInput {
  summary?: string;
  autoPush?: boolean;
}

export interface RecordChangeInput {
  entityType: PendingChangeEntityType;
  entityId: string;
  action: PendingChangeAction;
  payload: any;
}

export type GDriveUpdateSource = 'SPARKS' | 'COMMIT' | 'BUS';
export type GDriveUpdateStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'PULLED';

export interface GDriveUpdateItem {
  id: string;
  fileName: string;
  title: string;
  noteId?: string | null;
  noteType?: NoteType | string | null;
  status: GDriveUpdateStatus;
  action: 'CREATE' | 'UPDATE' | 'SYNC';
  updatedAt: string;
  source: GDriveUpdateSource;
  summary?: string | null;
  folderPath?: string | null;
  fileSize?: number | null;
  author?: string | null;
  /** @deprecated Use author */
  curator?: string | null;
}

export interface GDriveRecentUpdatesResponse {
  totalCount: number;
  lastSyncAt: string | null;
  items: GDriveUpdateItem[];
}

export interface GDriveSyncResult {
  pushedCommits: string[];
  pulledCommits: string[];
  conflictNotes: string[];
  syncedAt: string;
  newUpdates?: GDriveUpdateItem[];
}

export * from './bus';
export * from './topology';








// ==========================================
// QUICK ADD MACROS / PRESETS
// ==========================================

export interface QuickAddMacro {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  feedId?: string | null;
  feedTitle?: string | null;
  folderPath?: string | null;
  folderPaths?: string[];
  noteType?: NoteType | string | null;
  hashtags?: string[];
  order?: number;
  isDefault?: boolean;
  isSystem?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateQuickAddMacroInput {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  feedId?: string;
  folderPath?: string;
  folderPaths?: string[];
  noteType?: NoteType | string;
  hashtags?: string[];
  order?: number;
  isDefault?: boolean;
}

export interface UpdateQuickAddMacroInput {
  name?: string;
  description?: string;
  icon?: string;
  color?: string;
  feedId?: string;
  folderPath?: string;
  folderPaths?: string[];
  noteType?: NoteType | string;
  hashtags?: string[];
  order?: number;
  isDefault?: boolean;
}

export interface GenerateNoteAiInput {
  title: string;
  category?: string;
  dateStr: string;
  context?: string;
  noteType?: string;
}

export interface GeneratedNoteEnrichment {
  description: string;
  hashtags: string[];
  suggestedTags?: string[];
  keyQuote?: string;
}

export interface ParsedLinkMetadata {
  kind: 'youtube' | 'webpage';
  url: string;
  canonicalUrl: string;
  videoId?: string;
  title: string;
  shortDescription?: string;
  description?: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  author?: string;
  channelUrl?: string;
  durationSeconds?: number;
  publishedAt?: string;
  suggestedHashtags?: string[];
}

