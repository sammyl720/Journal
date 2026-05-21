import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, FilePlus, ImagePlus, Images, Mic, PencilLine, Save, Sparkles, Trash2 } from 'lucide-react';
import { formatDate, parseTags } from '../journalUtils';
import type { ActiveDrawer } from '../journalUtils';
import type { JournalDraft, JournalEntry } from '../types';

type WorkspaceProps = {
  draft: JournalDraft;
  error: string;
  isConfigured: boolean;
  isEditing: boolean;
  isRecording: boolean;
  isSaving: boolean;
  selectedEntry: JournalEntry | null;
  status: string;
  onDeleteRequest: () => void;
  onDraftChange: (draft: JournalDraft) => void;
  onImageFiles: (files: FileList | null) => void;
  onOpenDrawer: (drawer: Exclude<ActiveDrawer, null>) => void;
  onSave: () => void;
  onToggleRecording: () => void;
};

export function Workspace({
  draft,
  error,
  isConfigured,
  isEditing,
  isRecording,
  isSaving,
  selectedEntry,
  status,
  onDeleteRequest,
  onDraftChange,
  onImageFiles,
  onOpenDrawer,
  onSave,
  onToggleRecording,
}: WorkspaceProps) {
  return (
    <section className="workspace">
      <header className={`topbar ${isEditing ? 'edit-mode' : 'create-mode'}`}>
        <div>
          <span className="eyebrow">{isEditing ? 'Editing saved entry' : 'Creating new entry'}</span>
          <h2>{isEditing ? selectedEntry?.title || 'Edit entry' : 'New journal entry'}</h2>
        </div>
        <div className="topbar-actions">
          <button className="ghost-button" type="button" onClick={() => onOpenDrawer('media')}>
            <Images size={17} />
            Media
          </button>
          <button className="ghost-button" type="button" onClick={() => onOpenDrawer('ai')}>
            <Bot size={17} />
            AI
          </button>
          <button className="ghost-button" type="button" onClick={onDeleteRequest} disabled={!isEditing}>
            <Trash2 size={17} />
            Delete
          </button>
          <button className="primary-button" type="button" onClick={onSave} disabled={isSaving}>
            <Save size={17} />
            {isSaving ? 'Saving' : isEditing ? 'Update' : 'Create'}
          </button>
        </div>
      </header>

      <div className={`mode-banner ${isEditing ? 'editing' : 'creating'}`}>
        <div className="mode-icon">
          {isEditing ? <PencilLine size={19} /> : <FilePlus size={19} />}
        </div>
        <div>
          <strong>{isEditing ? 'Editing an existing entry' : 'Adding a new entry'}</strong>
          <p>
            {isEditing && selectedEntry
              ? `Last updated ${formatDate(selectedEntry.updatedAt)}. Changes will update this saved entry.`
              : 'This draft is not saved yet. Use Create when the title and body are ready.'}
          </p>
        </div>
      </div>

      {selectedEntry?.aiStatus === 'complete' && selectedEntry.aiSummary ? (
        <section className="ai-insight-card">
          <div className="ai-insight-heading">
            <Sparkles size={18} />
            <h3>AI summary</h3>
          </div>
          <p>{selectedEntry.aiSummary}</p>
          <div className="ai-metadata-row">
            {selectedEntry.detectedMood ? <strong>{selectedEntry.detectedMood}</strong> : null}
            {selectedEntry.aiProcessedAt ? <span>{formatDate(selectedEntry.aiProcessedAt)}</span> : null}
          </div>
          {selectedEntry.aiTags.length > 0 ? (
            <div className="tag-row">
              {selectedEntry.aiTags.map((tag) => (
                <em key={tag}>{tag}</em>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {selectedEntry?.aiStatus === 'failed' && selectedEntry.aiError ? (
        <div className="notice error">{selectedEntry.aiError}</div>
      ) : null}

      {error ? <div className="notice error">{error}</div> : null}
      {status ? <div className="notice">{status}</div> : null}

      {!isConfigured ? (
        <div className="notice">
          Add Supabase environment variables to persist entries, uploads, and future AI metadata.
        </div>
      ) : null}

      <div className="editor-grid">
        <section className="editor-panel">
          <input
            className="title-input"
            value={draft.title}
            onChange={(event) => onDraftChange({ ...draft, title: event.target.value })}
            placeholder="Entry title"
          />
          <div className="meta-row">
            <input
              value={draft.mood}
              onChange={(event) => onDraftChange({ ...draft, mood: event.target.value })}
              placeholder="Mood"
            />
            <input
              value={draft.tags.join(', ')}
              onChange={(event) => onDraftChange({ ...draft, tags: parseTags(event.target.value) })}
              placeholder="Tags separated by commas"
            />
          </div>
          <textarea
            value={draft.contentMarkdown}
            onChange={(event) => onDraftChange({ ...draft, contentMarkdown: event.target.value })}
            placeholder="Write with Markdown..."
            spellCheck
          />
          <div className="attachment-toolbar">
            <label className="tool-button">
              <ImagePlus size={18} />
              Images
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => onImageFiles(event.target.files)}
              />
            </label>
            <button
              className={`tool-button ${isRecording ? 'recording' : ''}`}
              type="button"
              onClick={onToggleRecording}
            >
              <Mic size={18} />
              {isRecording ? 'Stop' : 'Voice note'}
            </button>
          </div>
        </section>

        <section className="preview-panel">
          <div className="preview-header">
            <span>Preview</span>
            {draft.mood ? <strong>{draft.mood}</strong> : null}
          </div>
          <article className="markdown-body">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {draft.contentMarkdown || '_Start writing to preview your entry._'}
            </ReactMarkdown>
          </article>
        </section>
      </div>
    </section>
  );
}
