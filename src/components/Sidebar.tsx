import { CalendarDays, FilePlus, Search, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { formatDate } from '../journalUtils';
import type { ActiveDrawer } from '../journalUtils';
import type { JournalEntry, JournalSearchMatch } from '../types';

type SidebarProps = {
  entries: JournalEntry[];
  isConfigured: boolean;
  isEditing: boolean;
  isLoading: boolean;
  query: string;
  selectedId: string | null;
  semanticMatches: JournalSearchMatch[];
  semanticMatchById: Map<string, JournalSearchMatch>;
  sessionEmail: string | null;
  onNewEntry: () => void;
  onOpenDrawer: (drawer: Exclude<ActiveDrawer, null>) => void;
  onQueryChange: (query: string) => void;
  onSelectEntry: (entry: JournalEntry) => void;
};

export function Sidebar({
  entries,
  isConfigured,
  isEditing,
  isLoading,
  query,
  selectedId,
  semanticMatches,
  semanticMatchById,
  sessionEmail,
  onNewEntry,
  onOpenDrawer,
  onQueryChange,
  onSelectEntry,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-row">
        <div>
          <h1>Journal</h1>
          <p>{isConfigured ? 'Private Supabase journal' : 'Local demo mode'}</p>
        </div>
        <button className="new-entry-button" type="button" onClick={onNewEntry}>
          <FilePlus size={18} />
          New
        </button>
      </div>

      <div className="sidebar-quick-actions">
        <button className="drawer-launch" type="button" onClick={() => onOpenDrawer('account')}>
          {sessionEmail ? <UserRound size={18} /> : <ShieldCheck size={18} />}
          <span>
            <strong>{sessionEmail ? 'Account' : 'Sign in'}</strong>
            <small>{sessionEmail ?? 'Sync settings'}</small>
          </span>
        </button>
        <button className="drawer-launch" type="button" onClick={() => onOpenDrawer('search')}>
          <Sparkles size={18} />
          <span>
            <strong>AI search</strong>
            <small>
              {semanticMatches.length > 0
                ? `${semanticMatches.length} ranked results`
                : 'Semantic lookup'}
            </small>
          </span>
        </button>
      </div>

      <div className="search-box">
        <Search size={17} />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search entries"
        />
      </div>

      <div className="entry-list">
        {!isEditing ? (
          <div className="draft-card">
            <FilePlus size={16} />
            <span>Composing a new entry</span>
          </div>
        ) : null}
        {isLoading ? <p className="muted">Loading entries...</p> : null}
        {entries.map((entry) => (
          <button
            className={`entry-card ${entry.id === selectedId ? 'active' : ''}`}
            type="button"
            key={entry.id}
            onClick={() => onSelectEntry(entry)}
          >
            <span>{entry.title}</span>
            <small>
              <CalendarDays size={13} />
              {formatDate(entry.updatedAt)}
            </small>
            {entry.id === selectedId ? <strong className="entry-state">Editing</strong> : null}
            {semanticMatchById.has(entry.id) ? (
              <strong className="entry-state ai-match">
                {Math.round((semanticMatchById.get(entry.id)?.similarity ?? 0) * 100)}% match
              </strong>
            ) : null}
            <p>{entry.contentMarkdown.replace(/[#*_>`-]/g, '').slice(0, 110)}</p>
            <div className="tag-row">
              {entry.tags.slice(0, 3).map((tag) => (
                <em key={tag}>{tag}</em>
              ))}
            </div>
          </button>
        ))}
        {!isLoading && entries.length === 0 ? (
          <p className="muted">No entries match this search.</p>
        ) : null}
      </div>
    </aside>
  );
}
