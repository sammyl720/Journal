import { describe, expect, it } from 'vitest';
import {
  createSemanticMatchMap,
  emptyDraft,
  entryToDraft,
  fileToDraftAttachment,
  filterEntries,
  parseTags,
} from './journalUtils';
import { makeEntry } from './test/factories';

describe('journalUtils', () => {
  it('creates an empty draft with all editable fields initialized', () => {
    expect(emptyDraft()).toEqual({
      title: '',
      contentMarkdown: '',
      mood: '',
      tags: [],
      attachments: [],
    });
  });

  it('converts a saved entry into an editable draft without persisted attachments', () => {
    const entry = makeEntry({
      id: 'saved-entry',
      title: 'Saved',
      attachments: [
        {
          id: 'attachment-1',
          entryId: 'saved-entry',
          kind: 'image',
          fileName: 'photo.png',
          url: 'https://example.com/photo.png',
          mimeType: 'image/png',
          sizeBytes: 123,
          createdAt: '2026-01-01T10:00:00.000Z',
        },
      ],
    });

    expect(entryToDraft(entry)).toEqual({
      id: 'saved-entry',
      title: 'Saved',
      contentMarkdown: entry.contentMarkdown,
      mood: entry.mood,
      tags: entry.tags,
      attachments: [],
    });
  });

  it('parses comma-separated tags and ignores empty values', () => {
    expect(parseTags(' demo, morning, , planning ,,')).toEqual(['demo', 'morning', 'planning']);
  });

  it('creates draft attachments with injectable browser dependencies', () => {
    const file = new File(['image'], 'photo.png', { type: 'image/png' });

    expect(
      fileToDraftAttachment(file, 'image', {
        createId: () => 'draft-attachment-1',
        createObjectUrl: () => 'blob:mock-url',
      }),
    ).toEqual({
      id: 'draft-attachment-1',
      kind: 'image',
      file,
      url: 'blob:mock-url',
    });
  });

  it('filters entries by title, body, mood, and tags', () => {
    const morning = makeEntry({ id: 'morning', title: 'Morning pages', tags: ['reflection'] });
    const evening = makeEntry({
      id: 'evening',
      title: 'Dinner notes',
      contentMarkdown: 'A long walk after work.',
      mood: 'Settled',
      tags: ['evening'],
    });

    expect(filterEntries([morning, evening], 'walk', [])).toEqual([evening]);
    expect(filterEntries([morning, evening], 'reflection', [])).toEqual([morning]);
    expect(filterEntries([morning, evening], '', [])).toEqual([morning, evening]);
  });

  it('uses semantic match order and can filter ranked results by AI fields', () => {
    const first = makeEntry({
      id: 'first',
      title: 'Workout',
      aiSummary: 'Felt energized after lifting.',
      aiTags: ['energy'],
    });
    const second = makeEntry({
      id: 'second',
      title: 'Planning',
      aiSummary: 'Reviewed quarterly goals.',
      aiTags: ['work'],
    });
    const matches = [
      { entryId: 'second', title: 'Planning', aiSummary: 'Reviewed quarterly goals.', similarity: 0.9 },
      { entryId: 'first', title: 'Workout', aiSummary: 'Felt energized after lifting.', similarity: 0.8 },
    ];

    expect(filterEntries([first, second], '', matches)).toEqual([second, first]);
    expect(filterEntries([first, second], 'energized', matches)).toEqual([first]);
  });

  it('indexes semantic matches by entry id', () => {
    const matchMap = createSemanticMatchMap([
      { entryId: 'entry-1', title: 'One', aiSummary: null, similarity: 0.7 },
    ]);

    expect(matchMap.get('entry-1')?.similarity).toBe(0.7);
  });
});
