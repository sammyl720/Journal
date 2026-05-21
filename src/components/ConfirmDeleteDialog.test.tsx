import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { makeEntry } from '../test/factories';

describe('ConfirmDeleteDialog', () => {
  it('confirms or cancels entry deletion', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onDelete = vi.fn();

    render(
      <ConfirmDeleteDialog
        entry={makeEntry({ title: 'Entry to remove' })}
        onCancel={onCancel}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Entry to remove' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    await user.click(screen.getByRole('button', { name: /delete entry/i }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
