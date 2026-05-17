export type AttachmentKind = 'image' | 'audio';
export type AiStatus = 'idle' | 'processing' | 'complete' | 'failed';

export interface JournalAttachment {
  id: string;
  entryId: string;
  kind: AttachmentKind;
  fileName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  transcription?: string | null;
}

export interface JournalEntry {
  id: string;
  title: string;
  contentMarkdown: string;
  mood: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  aiSummary?: string | null;
  aiTags: string[];
  detectedMood?: string | null;
  aiStatus: AiStatus;
  aiError?: string | null;
  aiProcessedAt?: string | null;
  excludeFromAi: boolean;
  attachments: JournalAttachment[];
}

export interface JournalSearchMatch {
  entryId: string;
  title: string;
  aiSummary?: string | null;
  similarity: number;
}

export interface DraftAttachment {
  id: string;
  kind: AttachmentKind;
  file: File;
  url: string;
}

export interface JournalDraft {
  id?: string;
  title: string;
  contentMarkdown: string;
  mood: string;
  tags: string[];
  attachments: DraftAttachment[];
}

export interface JournalRepository {
  isConfigured: boolean;
  listEntries(): Promise<JournalEntry[]>;
  saveEntry(draft: JournalDraft): Promise<JournalEntry>;
  analyzeEntry(id: string): Promise<JournalEntry>;
  semanticSearch(query: string): Promise<JournalSearchMatch[]>;
  deleteEntry(id: string): Promise<void>;
}
