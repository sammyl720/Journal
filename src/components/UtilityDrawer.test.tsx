import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { UtilityDrawer } from './UtilityDrawer';
import { emptyDraft } from '../journalUtils';
import { makeEntry } from '../test/factories';

const renderDrawer = (overrides: Partial<Parameters<typeof UtilityDrawer>[0]> = {}) => {
  const props: Parameters<typeof UtilityDrawer>[0] = {
    activeDrawer: 'account',
    canAnalyzeEntry: true,
    canSemanticSearch: true,
    canSendMagicLink: true,
    draft: emptyDraft(),
    email: '',
    isAnalyzingEntry: false,
    isConfigured: true,
    isRecording: false,
    isSemanticSearching: false,
    isSendingMagicLink: false,
    isSigningOut: false,
    magicLinkCooldown: 0,
    selectedEntry: makeEntry(),
    semanticMatches: [],
    semanticQuery: '',
    sessionEmail: null,
    onAnalyzeEntry: vi.fn(),
    onClearSemanticSearch: vi.fn(),
    onClose: vi.fn(),
    onEmailChange: vi.fn(),
    onImageFiles: vi.fn(),
    onMagicLink: vi.fn(),
    onRemoveDraftAttachment: vi.fn(),
    onSemanticQueryChange: vi.fn(),
    onSemanticSearch: vi.fn(),
    onSignOut: vi.fn(),
    onToggleRecording: vi.fn(),
    ...overrides,
  };

  render(<UtilityDrawer {...props} />);
  return props;
};

describe('UtilityDrawer', () => {
  it('supports sign-in email entry and magic-link submission', async () => {
    const user = userEvent.setup();
    const props = renderDrawer({ activeDrawer: 'account', email: 'writer@example.com' });

    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
      target: { value: 'writer@example.com.test' },
    });
    await user.click(screen.getByRole('button', { name: /send magic link/i }));

    expect(props.onEmailChange).toHaveBeenLastCalledWith('writer@example.com.test');
    expect(props.onMagicLink).toHaveBeenCalledTimes(1);
  });

  it('shows signed-in account controls', async () => {
    const user = userEvent.setup();
    const props = renderDrawer({
      activeDrawer: 'account',
      sessionEmail: 'writer@example.com',
    });

    expect(screen.getByText('writer@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /log out/i }));
    expect(props.onSignOut).toHaveBeenCalledTimes(1);
  });

  it('runs and clears semantic search from the search drawer', async () => {
    const user = userEvent.setup();
    const props = renderDrawer({
      activeDrawer: 'search',
      semanticMatches: [{ entryId: 'entry-1', title: 'Entry', aiSummary: null, similarity: 0.81 }],
      semanticQuery: 'energy',
      sessionEmail: 'writer@example.com',
    });

    await user.click(screen.getByPlaceholderText('When did I feel energized?'));
    await user.keyboard('{Enter}');
    expect(props.onSemanticSearch).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /clear/i }));
    expect(props.onClearSemanticSearch).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1 ranked results active')).toBeInTheDocument();
  });

  it('renders media controls and draft attachment removal', async () => {
    const user = userEvent.setup();
    const file = new File(['image'], 'draft.png', { type: 'image/png' });
    const props = renderDrawer({
      activeDrawer: 'media',
      draft: {
        ...emptyDraft(),
        attachments: [{ id: 'draft-1', kind: 'image', file, url: 'blob:draft' }],
      },
      selectedEntry: makeEntry({
        attachments: [
          {
            id: 'saved-1',
            entryId: 'entry-1',
            kind: 'audio',
            fileName: 'saved.webm',
            url: 'blob:saved',
            mimeType: 'audio/webm',
            sizeBytes: 12,
            createdAt: '2026-01-01T10:00:00.000Z',
          },
        ],
      }),
    });

    expect(screen.getByText('saved.webm')).toBeInTheDocument();
    expect(screen.getByText('draft.png')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /voice note/i }));
    await user.click(screen.getByRole('button', { name: /remove draft\.png/i }));

    expect(props.onToggleRecording).toHaveBeenCalledTimes(1);
    expect(props.onRemoveDraftAttachment).toHaveBeenCalledWith('draft-1');
  });

  it('renders AI analysis state and disabled unauthenticated hint', () => {
    renderDrawer({
      activeDrawer: 'ai',
      canAnalyzeEntry: false,
      isConfigured: true,
      selectedEntry: makeEntry({ aiStatus: 'processing' }),
      sessionEmail: null,
    });

    expect(screen.getByText('processing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /analyzing/i })).toBeDisabled();
    expect(screen.getByText('Sign in before running AI analysis.')).toBeInTheDocument();
  });
});
