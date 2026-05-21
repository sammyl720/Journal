import type { DraftAttachment, JournalDraft, JournalEntry, JournalSearchMatch } from './types';

export type ActiveDrawer = 'account' | 'search' | 'media' | 'ai' | null;

export const MAGIC_LINK_COOLDOWN_SECONDS = 60;

export const emptyDraft = (): JournalDraft => ({
  title: '',
  contentMarkdown: '',
  mood: '',
  tags: [],
  attachments: [],
});

export const entryToDraft = (entry: JournalEntry): JournalDraft => ({
  id: entry.id,
  title: entry.title,
  contentMarkdown: entry.contentMarkdown,
  mood: entry.mood,
  tags: entry.tags,
  attachments: [],
});

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));

export const parseTags = (value: string) =>
  value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

type DraftAttachmentDependencies = {
  createId?: () => string;
  createObjectUrl?: (file: File) => string;
};

export const fileToDraftAttachment = (
  file: File,
  kind: DraftAttachment['kind'],
  dependencies: DraftAttachmentDependencies = {},
): DraftAttachment => ({
  id: dependencies.createId?.() ?? crypto.randomUUID(),
  kind,
  file,
  url: dependencies.createObjectUrl?.(file) ?? URL.createObjectURL(file),
});

export const createSemanticMatchMap = (semanticMatches: JournalSearchMatch[]) =>
  new Map(semanticMatches.map((match) => [match.entryId, match]));

const entrySearchText = (entry: JournalEntry, includeAiFields = false) =>
  [
    entry.title,
    entry.contentMarkdown,
    entry.mood,
    entry.tags.join(' '),
    ...(includeAiFields ? [entry.aiSummary ?? '', entry.aiTags.join(' ')] : []),
  ]
    .join(' ')
    .toLowerCase();

export const filterEntries = (
  entries: JournalEntry[],
  query: string,
  semanticMatches: JournalSearchMatch[],
) => {
  const normalizedQuery = query.toLowerCase().trim();

  if (semanticMatches.length > 0) {
    const entryById = new Map(entries.map((entry) => [entry.id, entry]));
    const rankedEntries = semanticMatches
      .map((match) => entryById.get(match.entryId))
      .filter((entry): entry is JournalEntry => Boolean(entry));

    if (!normalizedQuery) return rankedEntries;
    return rankedEntries.filter((entry) =>
      entrySearchText(entry, true).includes(normalizedQuery),
    );
  }

  if (!normalizedQuery) return entries;
  return entries.filter((entry) => entrySearchText(entry).includes(normalizedQuery));
};
