import type { JournalEntry } from '../types';

export const makeEntry = (overrides: Partial<JournalEntry> = {}): JournalEntry => ({
  id: 'entry-1',
  title: 'A quiet morning',
  contentMarkdown: 'Today started slowly, with coffee and planning.',
  mood: 'Reflective',
  tags: ['demo', 'morning'],
  createdAt: '2026-01-01T08:00:00.000Z',
  updatedAt: '2026-01-01T09:00:00.000Z',
  aiSummary: null,
  aiTags: [],
  detectedMood: null,
  aiStatus: 'idle',
  aiError: null,
  aiProcessedAt: null,
  excludeFromAi: false,
  attachments: [],
  ...overrides,
});
