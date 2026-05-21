import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDeleteDialog } from './components/ConfirmDeleteDialog';
import { Sidebar } from './components/Sidebar';
import { UtilityDrawer } from './components/UtilityDrawer';
import { Workspace } from './components/Workspace';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  createSemanticMatchMap,
  emptyDraft,
  entryToDraft,
  fileToDraftAttachment,
  filterEntries,
  MAGIC_LINK_COOLDOWN_SECONDS,
} from './journalUtils';
import type { ActiveDrawer } from './journalUtils';
import { journalRepository } from './services/journalRepository';
import type { JournalDraft, JournalEntry, JournalSearchMatch } from './types';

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
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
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
    () => createSemanticMatchMap(semanticMatches),
    [semanticMatches],
  );
  const filteredEntries = useMemo(
    () => filterEntries(entries, query, semanticMatches),
    [entries, query, semanticMatches],
  );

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

  const closeTransientUi = () => {
    setIsConfirmingDelete(false);
    setActiveDrawer(null);
  };

  const handleSelectEntry = (entry: JournalEntry) => {
    setSelectedId(entry.id);
    setDraft(entryToDraft(entry));
    closeTransientUi();
    setStatus('');
    setError('');
  };

  const handleNewEntry = () => {
    hasInitializedSelectionRef.current = true;
    setSelectedId(null);
    setDraft(emptyDraft());
    closeTransientUi();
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
      const nextSelected = nextEntries[0] ?? null;
      setEntries(nextEntries);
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
    setEntries((current) =>
      current.map((entry) =>
        entry.id === selectedEntry.id ? { ...entry, aiStatus: 'processing', aiError: null } : entry,
      ),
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
      <Sidebar
        entries={filteredEntries}
        isConfigured={journalRepository.isConfigured}
        isEditing={isEditing}
        isLoading={isLoading}
        query={query}
        selectedId={selectedId}
        semanticMatches={semanticMatches}
        semanticMatchById={semanticMatchById}
        sessionEmail={sessionEmail}
        onNewEntry={handleNewEntry}
        onOpenDrawer={setActiveDrawer}
        onQueryChange={setQuery}
        onSelectEntry={handleSelectEntry}
      />

      <Workspace
        draft={draft}
        error={error}
        isConfigured={isSupabaseConfigured}
        isEditing={isEditing}
        isRecording={isRecording}
        isSaving={isSaving}
        selectedEntry={selectedEntry}
        status={status}
        onDeleteRequest={() => setIsConfirmingDelete(true)}
        onDraftChange={setDraft}
        onImageFiles={handleImageFiles}
        onOpenDrawer={setActiveDrawer}
        onSave={handleSave}
        onToggleRecording={toggleRecording}
      />

      {activeDrawer ? (
        <UtilityDrawer
          activeDrawer={activeDrawer}
          canAnalyzeEntry={canAnalyzeEntry}
          canSemanticSearch={canSemanticSearch}
          canSendMagicLink={canSendMagicLink}
          draft={draft}
          email={email}
          isAnalyzingEntry={isAnalyzingEntry}
          isConfigured={isSupabaseConfigured}
          isRecording={isRecording}
          isSemanticSearching={isSemanticSearching}
          isSendingMagicLink={isSendingMagicLink}
          isSigningOut={isSigningOut}
          magicLinkCooldown={magicLinkCooldown}
          selectedEntry={selectedEntry}
          semanticMatches={semanticMatches}
          semanticQuery={semanticQuery}
          sessionEmail={sessionEmail}
          onAnalyzeEntry={handleAnalyzeEntry}
          onClearSemanticSearch={clearSemanticSearch}
          onClose={() => setActiveDrawer(null)}
          onEmailChange={setEmail}
          onImageFiles={handleImageFiles}
          onMagicLink={handleMagicLink}
          onRemoveDraftAttachment={removeDraftAttachment}
          onSemanticQueryChange={setSemanticQuery}
          onSemanticSearch={handleSemanticSearch}
          onSignOut={handleSignOut}
          onToggleRecording={toggleRecording}
        />
      ) : null}

      {isConfirmingDelete && selectedEntry ? (
        <ConfirmDeleteDialog
          entry={selectedEntry}
          onCancel={() => setIsConfirmingDelete(false)}
          onDelete={handleDelete}
        />
      ) : null}
    </main>
  );
}

export default App;
