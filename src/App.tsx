import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bot,
  CalendarDays,
  FilePlus,
  Headphones,
  ImagePlus,
  Images,
  LogOut,
  Mail,
  Mic,
  PencilLine,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { journalRepository } from './services/journalRepository';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { DraftAttachment, JournalDraft, JournalEntry, JournalSearchMatch } from './types';

const emptyDraft = (): JournalDraft => ({
  title: '',
  contentMarkdown: '',
  mood: '',
  tags: [],
  attachments: [],
});

const entryToDraft = (entry: JournalEntry): JournalDraft => ({
  id: entry.id,
  title: entry.title,
  contentMarkdown: entry.contentMarkdown,
  mood: entry.mood,
  tags: entry.tags,
  attachments: [],
});

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));

const parseTags = (value: string) =>
  value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

const fileToDraftAttachment = (file: File, kind: DraftAttachment['kind']): DraftAttachment => ({
  id: crypto.randomUUID(),
  kind,
  file,
  url: URL.createObjectURL(file),
});

const MAGIC_LINK_COOLDOWN_SECONDS = 60;

function App() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<JournalDraft>(() => emptyDraft());
  const [query, setQuery] = useState('');
  const [semanticQuery, setSemanticQuery] = useState('');
  const [semanticMatches, setSemanticMatches] = useState<JournalSearchMatch[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isSendingMagicLink, setIsSendingMagicLink] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isAnalyzingEntry, setIsAnalyzingEntry] = useState(false);
  const [isSemanticSearching, setIsSemanticSearching] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<'account' | 'search' | 'media' | 'ai' | null>(null);
  const [magicLinkCooldown, setMagicLinkCooldown] = useState(0);
  const [email, setEmail] = useState('');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const hasInitializedSelectionRef = useRef(false);

  const selectedEntry = useMemo(
    () => entries.find((entry) => entry.id === selectedId) ?? null,
    [entries, selectedId],
  );
  const isEditing = Boolean(draft.id && selectedEntry);
  const canSendMagicLink =
    isSupabaseConfigured && Boolean(email.trim()) && !isSendingMagicLink && magicLinkCooldown === 0;
  const canAnalyzeEntry =
    isSupabaseConfigured &&
    Boolean(sessionEmail) &&
    Boolean(selectedEntry) &&
    selectedEntry?.aiStatus !== 'processing' &&
    !isAnalyzingEntry;
  const canSemanticSearch =
    isSupabaseConfigured && Boolean(sessionEmail) && Boolean(semanticQuery.trim()) && !isSemanticSearching;

  const semanticMatchById = useMemo(
    () => new Map(semanticMatches.map((match) => [match.entryId, match])),
    [semanticMatches],
  );

  const filteredEntries = useMemo(() => {
    if (semanticMatches.length > 0) {
      const entryById = new Map(entries.map((entry) => [entry.id, entry]));
      const rankedEntries = semanticMatches
        .map((match) => entryById.get(match.entryId))
        .filter((entry): entry is JournalEntry => Boolean(entry));

      if (!query.trim()) return rankedEntries;

      const normalizedNestedQuery = query.toLowerCase().trim();
      return rankedEntries.filter((entry) =>
        [
          entry.title,
          entry.contentMarkdown,
          entry.mood,
          entry.tags.join(' '),
          entry.aiSummary ?? '',
          entry.aiTags.join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalizedNestedQuery),
      );
    }

    const normalizedQuery = query.toLowerCase().trim();
    if (!normalizedQuery) return entries;

    return entries.filter((entry) => {
      const searchable = [
        entry.title,
        entry.contentMarkdown,
        entry.mood,
        entry.tags.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(normalizedQuery);
    });
  }, [entries, query, semanticMatches]);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const nextEntries = await journalRepository.listEntries();
      setEntries(nextEntries);
      if (!hasInitializedSelectionRef.current && !selectedId && nextEntries[0]) {
        hasInitializedSelectionRef.current = true;
        setSelectedId(nextEntries[0].id);
        setDraft(entryToDraft(nextEntries[0]));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load entries.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadEntries();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      setSessionEmail(data.user?.email ?? null);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user.email ?? null);
      void loadEntries();
    });

    return () => data.subscription.unsubscribe();
  }, [loadEntries]);

  useEffect(() => {
    return () => {
      draft.attachments.forEach((attachment) => URL.revokeObjectURL(attachment.url));
    };
  }, [draft.attachments]);

  useEffect(() => {
    if (magicLinkCooldown === 0) return;

    const timer = window.setTimeout(() => {
      setMagicLinkCooldown((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [magicLinkCooldown]);

  const handleSelectEntry = (entry: JournalEntry) => {
    setSelectedId(entry.id);
    setDraft(entryToDraft(entry));
    setIsConfirmingDelete(false);
    setActiveDrawer(null);
    setStatus('');
    setError('');
  };

  const handleNewEntry = () => {
    hasInitializedSelectionRef.current = true;
    setSelectedId(null);
    setDraft(emptyDraft());
    setIsConfirmingDelete(false);
    setActiveDrawer(null);
    setStatus('');
    setError('');
  };

  const clearSemanticSearch = () => {
    setSemanticMatches([]);
    setSemanticQuery('');
  };

  const handleSave = async () => {
    if (!draft.title.trim() || !draft.contentMarkdown.trim()) {
      setError('Add a title and journal text before saving.');
      return;
    }

    setIsSaving(true);
    setError('');
    setStatus('');
    try {
      const saved = await journalRepository.saveEntry({
        ...draft,
        title: draft.title.trim(),
        mood: draft.mood.trim(),
      });
      setEntries((current) => {
        const withoutSaved = current.filter((entry) => entry.id !== saved.id);
        return [saved, ...withoutSaved].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      setSelectedId(saved.id);
      setDraft(entryToDraft(saved));
      setIsConfirmingDelete(false);
      setStatus('Saved');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save entry.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    setError('');
    try {
      await journalRepository.deleteEntry(selectedId);
      const nextEntries = entries.filter((entry) => entry.id !== selectedId);
      setEntries(nextEntries);
      const nextSelected = nextEntries[0] ?? null;
      setSelectedId(nextSelected?.id ?? null);
      setDraft(nextSelected ? entryToDraft(nextSelected) : emptyDraft());
      setIsConfirmingDelete(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to delete entry.');
    }
  };

  const handleImageFiles = (files: FileList | null) => {
    if (!files) return;
    const attachments = Array.from(files)
      .filter((file) => file.type.startsWith('image/'))
      .map((file) => fileToDraftAttachment(file, 'image'));
    setDraft((current) => ({
      ...current,
      attachments: [...current.attachments, ...attachments],
    }));
  };

  const toggleRecording = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      return;
    }

    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      });

      recorder.addEventListener('stop', () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `voice-note-${Date.now()}.webm`, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        setDraft((current) => ({
          ...current,
          attachments: [...current.attachments, fileToDraftAttachment(file, 'audio')],
        }));
        setIsRecording(false);
      });

      recorder.start();
      setIsRecording(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Microphone access is required to record a voice note.',
      );
    }
  };

  const handleMagicLink = async () => {
    if (!supabase || !canSendMagicLink) return;
    setError('');
    setStatus('');
    setIsSendingMagicLink(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (signInError) {
        if (signInError.message.toLowerCase().includes('rate limit')) {
          setMagicLinkCooldown(MAGIC_LINK_COOLDOWN_SECONDS);
          setError('Email rate limit exceeded. Wait about 60 seconds before requesting another magic link.');
        } else {
          setError(signInError.message);
        }
      } else {
        setMagicLinkCooldown(MAGIC_LINK_COOLDOWN_SECONDS);
        setStatus('Check your email for a sign-in link. You can request another link in 60 seconds.');
      }
    } finally {
      setIsSendingMagicLink(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setError('');
    setStatus('');
    setIsSigningOut(true);
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setError(signOutError.message);
        return;
      }
      setSessionEmail(null);
      setEntries([]);
      setSelectedId(null);
      setDraft(emptyDraft());
      setActiveDrawer(null);
      setStatus('Signed out');
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleAnalyzeEntry = async () => {
    if (!selectedEntry || !canAnalyzeEntry) return;

    setError('');
    setStatus('');
    setIsAnalyzingEntry(true);

    const processingEntry: JournalEntry = {
      ...selectedEntry,
      aiStatus: 'processing',
      aiError: null,
    };
    setEntries((current) =>
      current.map((entry) => (entry.id === selectedEntry.id ? processingEntry : entry)),
    );

    try {
      const analyzedEntry = await journalRepository.analyzeEntry(selectedEntry.id);
      const mergedEntry = {
        ...analyzedEntry,
        attachments: selectedEntry.attachments,
      };
      setEntries((current) =>
        current.map((entry) => (entry.id === selectedEntry.id ? mergedEntry : entry)),
      );
      setStatus('AI analysis complete');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Unable to analyze entry.';
      setEntries((current) =>
        current.map((entry) =>
          entry.id === selectedEntry.id
            ? { ...entry, aiStatus: 'failed', aiError: message }
            : entry,
        ),
      );
      setError(message);
    } finally {
      setIsAnalyzingEntry(false);
    }
  };

  const handleSemanticSearch = async () => {
    if (!canSemanticSearch) return;

    setError('');
    setStatus('');
    setIsSemanticSearching(true);

    try {
      const matches = await journalRepository.semanticSearch(semanticQuery.trim());
      setSemanticMatches(matches);

      if (matches.length === 0) {
        setStatus('No semantic matches found. Analyze more entries to improve AI search coverage.');
        return;
      }

      const firstMatchedEntry = entries.find((entry) => entry.id === matches[0].entryId);
      if (firstMatchedEntry) handleSelectEntry(firstMatchedEntry);
      setStatus(`Found ${matches.length} semantic ${matches.length === 1 ? 'match' : 'matches'}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to run semantic search.');
    } finally {
      setIsSemanticSearching(false);
    }
  };

  const removeDraftAttachment = (id: string) => {
    setDraft((current) => {
      const attachment = current.attachments.find((item) => item.id === id);
      if (attachment) URL.revokeObjectURL(attachment.url);
      return {
        ...current,
        attachments: current.attachments.filter((item) => item.id !== id),
      };
    });
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-row">
          <div>
            <h1>Journal</h1>
            <p>{journalRepository.isConfigured ? 'Private Supabase journal' : 'Local demo mode'}</p>
          </div>
          <button className="new-entry-button" type="button" onClick={handleNewEntry}>
            <FilePlus size={18} />
            New
          </button>
        </div>

        <div className="sidebar-quick-actions">
          <button className="drawer-launch" type="button" onClick={() => setActiveDrawer('account')}>
            {sessionEmail ? <UserRound size={18} /> : <ShieldCheck size={18} />}
            <span>
              <strong>{sessionEmail ? 'Account' : 'Sign in'}</strong>
              <small>{sessionEmail ?? 'Sync settings'}</small>
            </span>
          </button>
          <button className="drawer-launch" type="button" onClick={() => setActiveDrawer('search')}>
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
            onChange={(event) => setQuery(event.target.value)}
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
          {filteredEntries.map((entry) => (
            <button
              className={`entry-card ${entry.id === selectedId ? 'active' : ''}`}
              type="button"
              key={entry.id}
              onClick={() => handleSelectEntry(entry)}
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
          {!isLoading && filteredEntries.length === 0 ? (
            <p className="muted">No entries match this search.</p>
          ) : null}
        </div>
      </aside>

      <section className="workspace">
        <header className={`topbar ${isEditing ? 'edit-mode' : 'create-mode'}`}>
          <div>
            <span className="eyebrow">{isEditing ? 'Editing saved entry' : 'Creating new entry'}</span>
            <h2>{isEditing ? selectedEntry?.title || 'Edit entry' : 'New journal entry'}</h2>
          </div>
          <div className="topbar-actions">
            <button className="ghost-button" type="button" onClick={() => setActiveDrawer('media')}>
              <Images size={17} />
              Media
            </button>
            <button className="ghost-button" type="button" onClick={() => setActiveDrawer('ai')}>
              <Bot size={17} />
              AI
            </button>
            <button
              className="ghost-button"
              type="button"
              onClick={() => setIsConfirmingDelete(true)}
              disabled={!isEditing}
            >
              <Trash2 size={17} />
              Delete
            </button>
            <button className="primary-button" type="button" onClick={handleSave} disabled={isSaving}>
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

        {!isSupabaseConfigured ? (
          <div className="notice">
            Add Supabase environment variables to persist entries, uploads, and future AI metadata.
          </div>
        ) : null}

        <div className="editor-grid">
          <section className="editor-panel">
            <input
              className="title-input"
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              placeholder="Entry title"
            />
            <div className="meta-row">
              <input
                value={draft.mood}
                onChange={(event) => setDraft((current) => ({ ...current, mood: event.target.value }))}
                placeholder="Mood"
              />
              <input
                value={draft.tags.join(', ')}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, tags: parseTags(event.target.value) }))
                }
                placeholder="Tags separated by commas"
              />
            </div>
            <textarea
              value={draft.contentMarkdown}
              onChange={(event) =>
                setDraft((current) => ({ ...current, contentMarkdown: event.target.value }))
              }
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
                  onChange={(event) => handleImageFiles(event.target.files)}
                />
              </label>
              <button
                className={`tool-button ${isRecording ? 'recording' : ''}`}
                type="button"
                onClick={toggleRecording}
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

      {activeDrawer ? (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setActiveDrawer(null)}>
          <aside
            className={`utility-drawer ${activeDrawer === 'media' ? 'wide' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${activeDrawer}-drawer-title`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="drawer-header">
              <div>
                <span className="eyebrow">
                  {activeDrawer === 'account'
                    ? 'Account'
                    : activeDrawer === 'search'
                      ? 'AI search'
                      : activeDrawer === 'media'
                        ? 'Media'
                        : 'Entry intelligence'}
                </span>
                <h2 id={`${activeDrawer}-drawer-title`}>
                  {activeDrawer === 'account'
                    ? sessionEmail
                      ? 'Signed in'
                      : 'Sign in'
                    : activeDrawer === 'search'
                      ? 'Semantic search'
                      : activeDrawer === 'media'
                        ? 'Attachments'
                        : 'Analyze entry'}
                </h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={() => setActiveDrawer(null)}
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </div>

            {activeDrawer === 'account' ? (
              <section className={`auth-card drawer-card ${sessionEmail ? 'signed-in' : ''}`}>
                <div className="auth-card-header">
                  <div className="auth-avatar">
                    {sessionEmail ? <UserRound size={20} /> : <ShieldCheck size={20} />}
                  </div>
                  <div>
                    <strong>{sessionEmail ? 'Signed in' : 'Sign in'}</strong>
                    <p>
                      {sessionEmail
                        ? sessionEmail
                        : journalRepository.isConfigured
                          ? 'Use an allowed email to unlock syncing.'
                          : 'Local mode keeps data in this browser.'}
                    </p>
                  </div>
                </div>

                {isSupabaseConfigured ? (
                  sessionEmail ? (
                    <button
                      className="auth-action"
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                    >
                      <LogOut size={17} />
                      {isSigningOut ? 'Signing out' : 'Log out'}
                    </button>
                  ) : (
                    <div className="login-form">
                      <label htmlFor="login-email">Email</label>
                      <div className="login-input-row">
                        <Mail size={17} />
                        <input
                          id="login-email"
                          type="email"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          placeholder="you@example.com"
                        />
                      </div>
                      <button
                        className="primary-button"
                        type="button"
                        onClick={handleMagicLink}
                        disabled={!canSendMagicLink}
                      >
                        <Mail size={17} />
                        {isSendingMagicLink
                          ? 'Sending'
                          : magicLinkCooldown > 0
                            ? `Retry in ${magicLinkCooldown}s`
                            : 'Send magic link'}
                      </button>
                      <p className="login-hint">
                        Magic links can only be requested about once per minute for the same email.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="auth-footnote">Add Supabase environment variables to enable login.</div>
                )}
              </section>
            ) : null}

            {activeDrawer === 'search' ? (
              <section className="semantic-search-card drawer-card">
                <div>
                  <strong>AI search</strong>
                  <p>Find entries by meaning, not exact words.</p>
                </div>
                <div className="semantic-input-row">
                  <Sparkles size={17} />
                  <input
                    type="search"
                    value={semanticQuery}
                    onChange={(event) => setSemanticQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void handleSemanticSearch();
                    }}
                    placeholder="When did I feel energized?"
                  />
                </div>
                <div className="semantic-actions">
                  <button
                    className="primary-button"
                    type="button"
                    onClick={handleSemanticSearch}
                    disabled={!canSemanticSearch}
                  >
                    <Sparkles size={17} />
                    {isSemanticSearching ? 'Searching' : 'Search'}
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={clearSemanticSearch}
                    disabled={semanticMatches.length === 0 && !semanticQuery}
                  >
                    Clear
                  </button>
                </div>
                {semanticMatches.length > 0 ? (
                  <p className="semantic-result-count">{semanticMatches.length} ranked results active</p>
                ) : null}
                {!sessionEmail && isSupabaseConfigured ? (
                  <p className="semantic-result-count">Sign in before using AI search.</p>
                ) : null}
              </section>
            ) : null}

            {activeDrawer === 'media' ? (
              <section className="media-section drawer-card">
                <div className="section-heading">
                  <h3>Media</h3>
                  <p>Images and voice notes are attached to the saved entry.</p>
                </div>
                <div className="attachment-toolbar drawer-toolbar">
                  <label className="tool-button">
                    <ImagePlus size={18} />
                    Images
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => handleImageFiles(event.target.files)}
                    />
                  </label>
                  <button
                    className={`tool-button ${isRecording ? 'recording' : ''}`}
                    type="button"
                    onClick={toggleRecording}
                  >
                    <Mic size={18} />
                    {isRecording ? 'Stop' : 'Voice note'}
                  </button>
                </div>
                <div className="media-grid">
                  {selectedEntry?.attachments.map((attachment) => (
                    <div className="media-card" key={attachment.id}>
                      {attachment.kind === 'image' ? (
                        <img src={attachment.url} alt={attachment.fileName} />
                      ) : (
                        <div className="audio-card">
                          <Headphones size={28} />
                          <audio src={attachment.url} controls />
                        </div>
                      )}
                      <span>{attachment.fileName}</span>
                    </div>
                  ))}
                  {draft.attachments.map((attachment) => (
                    <div className="media-card draft-media" key={attachment.id}>
                      <button
                        className="remove-media"
                        type="button"
                        onClick={() => removeDraftAttachment(attachment.id)}
                        aria-label={`Remove ${attachment.file.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                      {attachment.kind === 'image' ? (
                        <img src={attachment.url} alt={attachment.file.name} />
                      ) : (
                        <div className="audio-card">
                          <Headphones size={28} />
                          <audio src={attachment.url} controls />
                        </div>
                      )}
                      <span>{attachment.file.name}</span>
                    </div>
                  ))}
                  {!selectedEntry?.attachments.length && !draft.attachments.length ? (
                    <p className="muted">No media attached yet.</p>
                  ) : null}
                </div>
              </section>
            ) : null}

            {activeDrawer === 'ai' ? (
              <aside className="ai-panel drawer-card">
                <div className="ai-icon">
                  <Bot size={22} />
                </div>
                <h3>Entry intelligence</h3>
                <p>
                  Generate a summary, suggested tags, detected mood, and a search embedding for the
                  selected entry.
                </p>
                <div className={`ai-status-pill ${selectedEntry?.aiStatus ?? 'idle'}`}>
                  {selectedEntry?.aiStatus ?? 'idle'}
                </div>
                <button
                  className="ai-query"
                  type="button"
                  onClick={handleAnalyzeEntry}
                  disabled={!canAnalyzeEntry}
                >
                  <Sparkles size={17} />
                  {isAnalyzingEntry || selectedEntry?.aiStatus === 'processing'
                    ? 'Analyzing'
                    : 'Analyze entry'}
                </button>
                {!sessionEmail && isSupabaseConfigured ? (
                  <p className="ai-panel-note">Sign in before running AI analysis.</p>
                ) : null}
              </aside>
            ) : null}
          </aside>
        </div>
      ) : null}

      {isConfirmingDelete && selectedEntry ? (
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
              <h2 id="delete-dialog-title">{selectedEntry.title}</h2>
              <p>
                This will permanently delete the journal entry and its attachment records. This
                action cannot be undone.
              </p>
            </div>
            <div className="dialog-actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => setIsConfirmingDelete(false)}
              >
                Cancel
              </button>
              <button className="danger-button" type="button" onClick={handleDelete}>
                <Trash2 size={17} />
                Delete entry
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

export default App;
