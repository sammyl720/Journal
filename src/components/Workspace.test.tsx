import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Workspace } from './Workspace';
import { makeEntry } from '../test/factories';
import { emptyDraft } from '../journalUtils';

const renderWorkspace = (overrides: Partial<Parameters<typeof Workspace>[0]> = {}) => {
  const props: Parameters<typeof Workspace>[0] = {
    draft: {
      ...emptyDraft(),
      title: 'Draft title',
      contentMarkdown: '## Hello\n\nThis is **markdown**.',
      mood: 'Focused',
      tags: ['writing'],
    },
    error: '',
    isConfigured: true,
    isEditing: true,
    isRecording: false,
    isSaving: false,
    selectedEntry: makeEntry({ title: 'Saved title' }),
    status: '',
    onDeleteRequest: vi.fn(),
    onDraftChange: vi.fn(),
    onImageFiles: vi.fn(),
    onOpenDrawer: vi.fn(),
    onSave: vi.fn(),
    onToggleRecording: vi.fn(),
    ...overrides,
  };

  render(<Workspace {...props} />);
  return props;
};

describe('Workspace', () => {
  it('renders edit state, markdown preview, and topbar actions', async () => {
    const user = userEvent.setup();
    const props = renderWorkspace();

    expect(screen.getByRole('heading', { name: 'Saved title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hello' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /media/i }));
    await user.click(screen.getByRole('button', { name: /^ai$/i }));
    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /update/i }));

    expect(props.onOpenDrawer).toHaveBeenCalledWith('media');
    expect(props.onOpenDrawer).toHaveBeenCalledWith('ai');
    expect(props.onDeleteRequest).toHaveBeenCalledTimes(1);
    expect(props.onSave).toHaveBeenCalledTimes(1);
  });

  it('emits draft edits and recording actions', async () => {
    const user = userEvent.setup();
    const props = renderWorkspace();

    fireEvent.change(screen.getByPlaceholderText('Mood'), { target: { value: 'Calm' } });
    expect(props.onDraftChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mood: 'Calm' }),
    );

    fireEvent.change(screen.getByPlaceholderText('Tags separated by commas'), {
      target: { value: 'home, focus' },
    });
    expect(props.onDraftChange).toHaveBeenCalledWith(
      expect.objectContaining({ tags: ['home', 'focus'] }),
    );

    await user.click(screen.getByRole('button', { name: /voice note/i }));
    expect(props.onToggleRecording).toHaveBeenCalledTimes(1);
  });

  it('shows error, status, and local-mode persistence notice', () => {
    renderWorkspace({
      error: 'Unable to save entry.',
      isConfigured: false,
      status: 'Saved',
    });

    expect(screen.getByText('Unable to save entry.')).toBeInTheDocument();
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(screen.getByText(/Add Supabase environment variables/)).toBeInTheDocument();
  });
});
