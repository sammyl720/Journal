import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { makeEntry } from './test/factories';
import type { JournalDraft, JournalEntry, JournalRepository } from './types';

const { repositoryMock } = vi.hoisted(() => ({
  repositoryMock: {
    isConfigured: false,
    listEntries: vi.fn(),
    saveEntry: vi.fn(),
    analyzeEntry: vi.fn(),
    semanticSearch: vi.fn(),
    deleteEntry: vi.fn(),
  } as unknown as JournalRepository,
}));

vi.mock('./services/journalRepository', () => ({
  journalRepository: repositoryMock,
}));

vi.mock('./lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

const savedEntryFromDraft = (draft: JournalDraft): JournalEntry =>
  makeEntry({
    id: draft.id ?? 'saved-entry',
    title: draft.title,
    contentMarkdown: draft.contentMarkdown,
    mood: draft.mood,
    tags: draft.tags,
    updatedAt: '2026-01-02T09:00:00.000Z',
  });

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(repositoryMock.listEntries).mockResolvedValue([
      makeEntry({ id: 'entry-1', title: 'Loaded entry' }),
    ]);
    vi.mocked(repositoryMock.saveEntry).mockImplementation(async (draft) => savedEntryFromDraft(draft));
    vi.mocked(repositoryMock.deleteEntry).mockResolvedValue();
    vi.mocked(repositoryMock.analyzeEntry).mockResolvedValue(makeEntry({ aiStatus: 'complete' }));
    vi.mocked(repositoryMock.semanticSearch).mockResolvedValue([]);
  });

  it('loads entries and selects the first entry for editing', async () => {
    render(<App />);

    expect(await screen.findByRole('button', { name: /loaded entry/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Loaded entry' })).toBeInTheDocument();
    expect(repositoryMock.listEntries).toHaveBeenCalled();
  });

  it('validates required save fields for new entries', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /loaded entry/i });
    await user.click(screen.getByRole('button', { name: /^new$/i }));
    await user.click(screen.getByRole('button', { name: /create/i }));

    expect(screen.getByText('Add a title and journal text before saving.')).toBeInTheDocument();
    expect(repositoryMock.saveEntry).not.toHaveBeenCalled();
  });

  it('saves a new entry through the repository and shows saved status', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /loaded entry/i });
    await user.click(screen.getByRole('button', { name: /^new$/i }));
    await user.type(screen.getByPlaceholderText('Entry title'), ' New title ');
    await user.type(screen.getByPlaceholderText('Mood'), ' Calm ');
    await user.type(screen.getByPlaceholderText('Write with Markdown...'), 'Body text');
    await user.click(screen.getByRole('button', { name: /create/i }));

    await waitFor(() => expect(repositoryMock.saveEntry).toHaveBeenCalledTimes(1));
    expect(repositoryMock.saveEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'New title',
        mood: 'Calm',
        contentMarkdown: 'Body text',
      }),
    );
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('deletes the selected entry after confirmation', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /loaded entry/i });
    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await user.click(screen.getByRole('button', { name: /delete entry/i }));

    await waitFor(() => expect(repositoryMock.deleteEntry).toHaveBeenCalledWith('entry-1'));
  });
});
