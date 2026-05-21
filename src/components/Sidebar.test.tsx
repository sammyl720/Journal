import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Sidebar } from './Sidebar';
import { makeEntry } from '../test/factories';

describe('Sidebar', () => {
  it('renders entries and dispatches selection/search/drawer actions', async () => {
    const user = userEvent.setup();
    const entry = makeEntry({ id: 'entry-1', title: 'Morning pages' });
    const onOpenDrawer = vi.fn();
    const onQueryChange = vi.fn();
    const onSelectEntry = vi.fn();

    render(
      <Sidebar
        entries={[entry]}
        isConfigured
        isEditing
        isLoading={false}
        query=""
        selectedId="entry-1"
        semanticMatches={[{ entryId: 'entry-1', title: 'Morning pages', aiSummary: null, similarity: 0.82 }]}
        semanticMatchById={new Map([['entry-1', { entryId: 'entry-1', title: 'Morning pages', aiSummary: null, similarity: 0.82 }]])}
        sessionEmail="writer@example.com"
        onNewEntry={vi.fn()}
        onOpenDrawer={onOpenDrawer}
        onQueryChange={onQueryChange}
        onSelectEntry={onSelectEntry}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Journal' })).toBeInTheDocument();
    expect(screen.getByText('82% match')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /account/i }));
    expect(onOpenDrawer).toHaveBeenCalledWith('account');

    await user.click(screen.getByRole('button', { name: /morning pages/i }));
    expect(onSelectEntry).toHaveBeenCalledWith(entry);

    fireEvent.change(screen.getByPlaceholderText('Search entries'), { target: { value: 'coffee' } });
    expect(onQueryChange).toHaveBeenLastCalledWith('coffee');
  });

  it('shows draft and empty states', () => {
    render(
      <Sidebar
        entries={[]}
        isConfigured={false}
        isEditing={false}
        isLoading={false}
        query=""
        selectedId={null}
        semanticMatches={[]}
        semanticMatchById={new Map()}
        sessionEmail={null}
        onNewEntry={vi.fn()}
        onOpenDrawer={vi.fn()}
        onQueryChange={vi.fn()}
        onSelectEntry={vi.fn()}
      />,
    );

    expect(screen.getByText('Local demo mode')).toBeInTheDocument();
    expect(screen.getByText('Composing a new entry')).toBeInTheDocument();
    expect(screen.getByText('No entries match this search.')).toBeInTheDocument();
  });
});
