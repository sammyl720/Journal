export type AttachmentKind = 'image' | 'audio';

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
  attachments: JournalAttachment[];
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
  deleteEntry(id: string): Promise<void>;
}
