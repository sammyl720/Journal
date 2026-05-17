import { ATTACHMENT_BUCKET, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  DraftAttachment,
  JournalAttachment,
  JournalDraft,
  JournalEntry,
  JournalRepository,
  JournalSearchMatch,
} from '../types';

type EntryRow = {
  id: string;
  title: string;
  content_markdown: string;
  mood: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
  ai_summary: string | null;
  ai_tags: string[] | null;
  detected_mood: string | null;
  ai_status: 'idle' | 'processing' | 'complete' | 'failed' | null;
  ai_error: string | null;
  ai_processed_at: string | null;
  exclude_from_ai: boolean | null;
};

type AttachmentRow = {
  id: string;
  entry_id: string;
  kind: 'image' | 'audio';
  file_name: string;
  public_url: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  transcription: string | null;
  created_at: string;
};

type SearchMatchRow = {
  id: string;
  title: string;
  ai_summary: string | null;
  similarity: number;
};

const createId = () => crypto.randomUUID();

const now = () => new Date().toISOString();

const mapEntry = (row: EntryRow, attachments: JournalAttachment[] = []): JournalEntry => ({
  id: row.id,
  title: row.title,
  contentMarkdown: row.content_markdown,
  mood: row.mood ?? '',
  tags: row.tags ?? [],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  aiSummary: row.ai_summary,
  aiTags: row.ai_tags ?? [],
  detectedMood: row.detected_mood,
  aiStatus: row.ai_status ?? 'idle',
  aiError: row.ai_error,
  aiProcessedAt: row.ai_processed_at,
  excludeFromAi: row.exclude_from_ai ?? false,
  attachments,
});

const entrySelect =
  'id,title,content_markdown,mood,tags,created_at,updated_at,ai_summary,ai_tags,detected_mood,ai_status,ai_error,ai_processed_at,exclude_from_ai';

const mapAttachment = (row: AttachmentRow): JournalAttachment => ({
  id: row.id,
  entryId: row.entry_id,
  kind: row.kind,
  fileName: row.file_name,
  url: row.public_url ?? '',
  mimeType: row.mime_type ?? '',
  sizeBytes: row.size_bytes ?? 0,
  createdAt: row.created_at,
  transcription: row.transcription,
});

const mapSearchMatch = (row: SearchMatchRow): JournalSearchMatch => ({
  entryId: row.id,
  title: row.title,
  aiSummary: row.ai_summary,
  similarity: row.similarity,
});

class MemoryJournalRepository implements JournalRepository {
  isConfigured = false;
  #entries: JournalEntry[] = [
    {
      id: createId(),
      title: 'A quiet morning',
      contentMarkdown:
        '## First note\n\nToday started slowly, which gave me room to think.\n\n- Coffee\n- Planning\n- A short walk\n\n> This app supports **Markdown**, tables, task lists, images, and audio notes.',
      mood: 'Reflective',
      tags: ['demo', 'morning'],
      createdAt: now(),
      updatedAt: now(),
      aiSummary: null,
      aiTags: [],
      detectedMood: null,
      aiStatus: 'idle',
      aiError: null,
      aiProcessedAt: null,
      excludeFromAi: false,
      attachments: [],
    },
  ];

  async listEntries() {
    return [...this.#entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveEntry(draft: JournalDraft) {
    const existing = draft.id ? this.#entries.find((entry) => entry.id === draft.id) : undefined;
    const timestamp = now();
    const entryId = existing?.id ?? draft.id ?? createId();
    const entry: JournalEntry = {
      id: entryId,
      title: draft.title,
      contentMarkdown: draft.contentMarkdown,
      mood: draft.mood,
      tags: draft.tags,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      aiSummary: existing?.aiSummary ?? null,
      aiTags: existing?.aiTags ?? [],
      detectedMood: existing?.detectedMood ?? null,
      aiStatus: existing?.aiStatus ?? 'idle',
      aiError: existing?.aiError ?? null,
      aiProcessedAt: existing?.aiProcessedAt ?? null,
      excludeFromAi: existing?.excludeFromAi ?? false,
      attachments: [
        ...(existing?.attachments ?? []),
        ...draft.attachments.map((attachment) => draftAttachmentToJournalAttachment(attachment, entryId)),
      ],
    };

    this.#entries = existing
      ? this.#entries.map((item) => (item.id === entry.id ? entry : item))
      : [entry, ...this.#entries];

    return entry;
  }

  async deleteEntry(id: string) {
    this.#entries = this.#entries.filter((entry) => entry.id !== id);
  }

  async analyzeEntry(id: string) {
    const entry = this.#entries.find((item) => item.id === id);
    if (!entry) throw new Error('Entry not found.');

    const analyzedEntry: JournalEntry = {
      ...entry,
      aiSummary: 'Demo summary: AI analysis is available after Supabase Edge Functions are deployed.',
      aiTags: Array.from(new Set([...entry.tags, 'ai-ready'])),
      detectedMood: entry.mood || 'Reflective',
      aiStatus: 'complete',
      aiError: null,
      aiProcessedAt: now(),
    };

    this.#entries = this.#entries.map((item) => (item.id === id ? analyzedEntry : item));
    return analyzedEntry;
  }

  async semanticSearch(query: string) {
    const normalizedQuery = query.toLowerCase().trim();
    if (!normalizedQuery) return [];

    return this.#entries
      .filter((entry) =>
        [
          entry.title,
          entry.contentMarkdown,
          entry.aiSummary ?? '',
          entry.tags.join(' '),
          entry.aiTags.join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery),
      )
      .map((entry) => ({
        entryId: entry.id,
        title: entry.title,
        aiSummary: entry.aiSummary,
        similarity: 0.75,
      }));
  }
}

const draftAttachmentToJournalAttachment = (
  attachment: DraftAttachment,
  entryId: string,
): JournalAttachment => ({
  id: attachment.id,
  entryId,
  kind: attachment.kind,
  fileName: attachment.file.name,
  url: attachment.url,
  mimeType: attachment.file.type,
  sizeBytes: attachment.file.size,
  createdAt: now(),
  transcription: null,
});

class SupabaseJournalRepository implements JournalRepository {
  isConfigured = true;

  async listEntries() {
    if (!supabase) return [];

    const { data: entries, error: entriesError } = await supabase
      .from('journal_entries')
      .select(entrySelect)
      .order('updated_at', { ascending: false });

    if (entriesError) throw new Error(`Unable to load journal entries: ${entriesError.message}`);

    const ids = entries.map((entry) => entry.id);
    const { data: attachments, error: attachmentsError } = await supabase
      .from('journal_attachments')
      .select('id,entry_id,kind,file_name,public_url,mime_type,size_bytes,transcription,created_at')
      .in('entry_id', ids.length > 0 ? ids : ['00000000-0000-0000-0000-000000000000']);

    if (attachmentsError) {
      throw new Error(`Unable to load journal attachments: ${attachmentsError.message}`);
    }

    const attachmentsByEntry = new Map<string, JournalAttachment[]>();
    for (const row of attachments ?? []) {
      const attachment = mapAttachment(row as AttachmentRow);
      attachmentsByEntry.set(attachment.entryId, [
        ...(attachmentsByEntry.get(attachment.entryId) ?? []),
        attachment,
      ]);
    }

    return entries.map((row) => mapEntry(row as EntryRow, attachmentsByEntry.get(row.id) ?? []));
  }

  async saveEntry(draft: JournalDraft) {
    if (!supabase) throw new Error('Supabase is not configured.');

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw new Error(`Unable to verify signed-in user: ${userError.message}`);
    if (!user) throw new Error('Sign in is required before saving entries to Supabase.');

    const payload: {
      id?: string;
      user_id: string;
      title: string;
      content_markdown: string;
      mood: string | null;
      tags: string[];
      updated_at: string;
    } = {
      user_id: user.id,
      title: draft.title,
      content_markdown: draft.contentMarkdown,
      mood: draft.mood || null,
      tags: draft.tags,
      updated_at: now(),
    };

    if (draft.id) payload.id = draft.id;

    const { data: entryRow, error: entryError } = await supabase
      .from('journal_entries')
      .upsert(payload)
      .select(entrySelect)
      .single();

    if (entryError) throw new Error(`Entry save failed: ${entryError.message}`);

    await Promise.all(
      draft.attachments.map((attachment) => this.#uploadAttachment(entryRow.id, user.id, attachment)),
    );

    const { data: attachmentRows, error: attachmentError } = await supabase
      .from('journal_attachments')
      .select('id,entry_id,kind,file_name,public_url,mime_type,size_bytes,transcription,created_at')
      .eq('entry_id', entryRow.id);

    if (attachmentError) {
      throw new Error(`Attachment refresh failed: ${attachmentError.message}`);
    }

    return mapEntry(
      entryRow as EntryRow,
      (attachmentRows ?? []).map((row) => mapAttachment(row as AttachmentRow)),
    );
  }

  async deleteEntry(id: string) {
    if (!supabase) return;
    const { error } = await supabase.from('journal_entries').delete().eq('id', id);
    if (error) throw new Error(`Entry delete failed: ${error.message}`);
  }

  async analyzeEntry(id: string) {
    if (!supabase) throw new Error('Supabase is not configured.');

    const { data, error } = await supabase.functions.invoke('process-entry-ai', {
      body: { entry_id: id },
    });

    if (error) throw new Error(`AI analysis failed: ${error.message}`);
    if (!data?.entry) throw new Error('AI analysis did not return an updated entry.');

    return mapEntry(data.entry as EntryRow);
  }

  async semanticSearch(query: string) {
    if (!supabase) throw new Error('Supabase is not configured.');

    const { data, error } = await supabase.functions.invoke('semantic-search', {
      body: { query, match_count: 12 },
    });

    if (error) throw new Error(`Semantic search failed: ${error.message}`);
    if (!Array.isArray(data?.matches)) return [];

    return data.matches.map((row: SearchMatchRow) => mapSearchMatch(row));
  }

  async #uploadAttachment(entryId: string, userId: string, attachment: DraftAttachment) {
    if (!supabase) throw new Error('Supabase is not configured.');

    const storagePath = `${userId}/${entryId}/${attachment.id}-${attachment.file.name}`;
    const { error: uploadError } = await supabase.storage
      .from(ATTACHMENT_BUCKET)
      .upload(storagePath, attachment.file, { upsert: true });

    if (uploadError) throw new Error(`Attachment upload failed: ${uploadError.message}`);

    const { data: urlData } = supabase.storage
      .from(ATTACHMENT_BUCKET)
      .getPublicUrl(storagePath);

    const { data, error } = await supabase
      .from('journal_attachments')
      .insert({
        entry_id: entryId,
        user_id: userId,
        kind: attachment.kind,
        file_name: attachment.file.name,
        storage_path: storagePath,
        public_url: urlData.publicUrl,
        mime_type: attachment.file.type,
        size_bytes: attachment.file.size,
      })
      .select('id,entry_id,kind,file_name,public_url,mime_type,size_bytes,transcription,created_at')
      .single();

    if (error) throw new Error(`Attachment metadata save failed: ${error.message}`);
    return mapAttachment(data as AttachmentRow);
  }
}

export const journalRepository: JournalRepository = isSupabaseConfigured
  ? new SupabaseJournalRepository()
  : new MemoryJournalRepository();
