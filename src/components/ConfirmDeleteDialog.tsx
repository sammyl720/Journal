import { Trash2 } from 'lucide-react';
import type { JournalEntry } from '../types';

type ConfirmDeleteDialogProps = {
  entry: JournalEntry;
  onCancel: () => void;
  onDelete: () => void;
};

export function ConfirmDeleteDialog({ entry, onCancel, onDelete }: ConfirmDeleteDialogProps) {
  return (
    <div className="dialog-backdrop" role="presentation">
      <section
        className="confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
      >
        <div className="dialog-icon">
          <Trash2 size={22} />
        </div>
        <div>
          <span className="eyebrow danger">Delete entry</span>
          <h2 id="delete-dialog-title">{entry.title}</h2>
          <p>
            This will permanently delete the journal entry and its attachment records. This action
            cannot be undone.
          </p>
        </div>
        <div className="dialog-actions">
          <button className="ghost-button" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="danger-button" type="button" onClick={onDelete}>
            <Trash2 size={17} />
            Delete entry
          </button>
        </div>
      </section>
    </div>
  );
}
