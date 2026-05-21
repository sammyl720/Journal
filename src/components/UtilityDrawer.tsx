import {
  Bot,
  Headphones,
  ImagePlus,
  LogOut,
  Mail,
  Mic,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import type { ActiveDrawer } from '../journalUtils';
import type { JournalDraft, JournalEntry, JournalSearchMatch } from '../types';

type UtilityDrawerProps = {
  activeDrawer: Exclude<ActiveDrawer, null>;
  canAnalyzeEntry: boolean;
  canSemanticSearch: boolean;
  canSendMagicLink: boolean;
  draft: JournalDraft;
  email: string;
  isAnalyzingEntry: boolean;
  isConfigured: boolean;
  isRecording: boolean;
  isSemanticSearching: boolean;
  isSendingMagicLink: boolean;
  isSigningOut: boolean;
  magicLinkCooldown: number;
  selectedEntry: JournalEntry | null;
  semanticMatches: JournalSearchMatch[];
  semanticQuery: string;
  sessionEmail: string | null;
  onAnalyzeEntry: () => void;
  onClearSemanticSearch: () => void;
  onClose: () => void;
  onEmailChange: (email: string) => void;
  onImageFiles: (files: FileList | null) => void;
  onMagicLink: () => void;
  onRemoveDraftAttachment: (id: string) => void;
  onSemanticQueryChange: (query: string) => void;
  onSemanticSearch: () => void;
  onSignOut: () => void;
  onToggleRecording: () => void;
};

const drawerEyebrow = (activeDrawer: Exclude<ActiveDrawer, null>) => {
  if (activeDrawer === 'account') return 'Account';
  if (activeDrawer === 'search') return 'AI search';
  if (activeDrawer === 'media') return 'Media';
  return 'Entry intelligence';
};

const drawerTitle = (
  activeDrawer: Exclude<ActiveDrawer, null>,
  sessionEmail: string | null,
) => {
  if (activeDrawer === 'account') return sessionEmail ? 'Signed in' : 'Sign in';
  if (activeDrawer === 'search') return 'Semantic search';
  if (activeDrawer === 'media') return 'Attachments';
  return 'Analyze entry';
};

export function UtilityDrawer({
  activeDrawer,
  canAnalyzeEntry,
  canSemanticSearch,
  canSendMagicLink,
  draft,
  email,
  isAnalyzingEntry,
  isConfigured,
  isRecording,
  isSemanticSearching,
  isSendingMagicLink,
  isSigningOut,
  magicLinkCooldown,
  selectedEntry,
  semanticMatches,
  semanticQuery,
  sessionEmail,
  onAnalyzeEntry,
  onClearSemanticSearch,
  onClose,
  onEmailChange,
  onImageFiles,
  onMagicLink,
  onRemoveDraftAttachment,
  onSemanticQueryChange,
  onSemanticSearch,
  onSignOut,
  onToggleRecording,
}: UtilityDrawerProps) {
  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={onClose}>
      <aside
        className={`utility-drawer ${activeDrawer === 'media' ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${activeDrawer}-drawer-title`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <span className="eyebrow">{drawerEyebrow(activeDrawer)}</span>
            <h2 id={`${activeDrawer}-drawer-title`}>{drawerTitle(activeDrawer, sessionEmail)}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close drawer">
            <X size={18} />
          </button>
        </div>

        {activeDrawer === 'account' ? (
          <AccountDrawer
            canSendMagicLink={canSendMagicLink}
            email={email}
            isConfigured={isConfigured}
            isSendingMagicLink={isSendingMagicLink}
            isSigningOut={isSigningOut}
            magicLinkCooldown={magicLinkCooldown}
            sessionEmail={sessionEmail}
            onEmailChange={onEmailChange}
            onMagicLink={onMagicLink}
            onSignOut={onSignOut}
          />
        ) : null}

        {activeDrawer === 'search' ? (
          <SearchDrawer
            canSemanticSearch={canSemanticSearch}
            isConfigured={isConfigured}
            isSemanticSearching={isSemanticSearching}
            semanticMatches={semanticMatches}
            semanticQuery={semanticQuery}
            sessionEmail={sessionEmail}
            onClearSemanticSearch={onClearSemanticSearch}
            onSemanticQueryChange={onSemanticQueryChange}
            onSemanticSearch={onSemanticSearch}
          />
        ) : null}

        {activeDrawer === 'media' ? (
          <MediaDrawer
            draft={draft}
            isRecording={isRecording}
            selectedEntry={selectedEntry}
            onImageFiles={onImageFiles}
            onRemoveDraftAttachment={onRemoveDraftAttachment}
            onToggleRecording={onToggleRecording}
          />
        ) : null}

        {activeDrawer === 'ai' ? (
          <AiDrawer
            canAnalyzeEntry={canAnalyzeEntry}
            isAnalyzingEntry={isAnalyzingEntry}
            isConfigured={isConfigured}
            selectedEntry={selectedEntry}
            sessionEmail={sessionEmail}
            onAnalyzeEntry={onAnalyzeEntry}
          />
        ) : null}
      </aside>
    </div>
  );
}

type AccountDrawerProps = Pick<
  UtilityDrawerProps,
  | 'canSendMagicLink'
  | 'email'
  | 'isConfigured'
  | 'isSendingMagicLink'
  | 'isSigningOut'
  | 'magicLinkCooldown'
  | 'sessionEmail'
  | 'onEmailChange'
  | 'onMagicLink'
  | 'onSignOut'
>;

function AccountDrawer({
  canSendMagicLink,
  email,
  isConfigured,
  isSendingMagicLink,
  isSigningOut,
  magicLinkCooldown,
  sessionEmail,
  onEmailChange,
  onMagicLink,
  onSignOut,
}: AccountDrawerProps) {
  return (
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
              : isConfigured
                ? 'Use an allowed email to unlock syncing.'
                : 'Local mode keeps data in this browser.'}
          </p>
        </div>
      </div>

      {isConfigured ? (
        sessionEmail ? (
          <button className="auth-action" type="button" onClick={onSignOut} disabled={isSigningOut}>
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
                onChange={(event) => onEmailChange(event.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <button className="primary-button" type="button" onClick={onMagicLink} disabled={!canSendMagicLink}>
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
  );
}

type SearchDrawerProps = Pick<
  UtilityDrawerProps,
  | 'canSemanticSearch'
  | 'isConfigured'
  | 'isSemanticSearching'
  | 'semanticMatches'
  | 'semanticQuery'
  | 'sessionEmail'
  | 'onClearSemanticSearch'
  | 'onSemanticQueryChange'
  | 'onSemanticSearch'
>;

function SearchDrawer({
  canSemanticSearch,
  isConfigured,
  isSemanticSearching,
  semanticMatches,
  semanticQuery,
  sessionEmail,
  onClearSemanticSearch,
  onSemanticQueryChange,
  onSemanticSearch,
}: SearchDrawerProps) {
  return (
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
          onChange={(event) => onSemanticQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onSemanticSearch();
          }}
          placeholder="When did I feel energized?"
        />
      </div>
      <div className="semantic-actions">
        <button className="primary-button" type="button" onClick={onSemanticSearch} disabled={!canSemanticSearch}>
          <Sparkles size={17} />
          {isSemanticSearching ? 'Searching' : 'Search'}
        </button>
        <button
          className="ghost-button"
          type="button"
          onClick={onClearSemanticSearch}
          disabled={semanticMatches.length === 0 && !semanticQuery}
        >
          Clear
        </button>
      </div>
      {semanticMatches.length > 0 ? (
        <p className="semantic-result-count">{semanticMatches.length} ranked results active</p>
      ) : null}
      {!sessionEmail && isConfigured ? (
        <p className="semantic-result-count">Sign in before using AI search.</p>
      ) : null}
    </section>
  );
}

type MediaDrawerProps = Pick<
  UtilityDrawerProps,
  | 'draft'
  | 'isRecording'
  | 'selectedEntry'
  | 'onImageFiles'
  | 'onRemoveDraftAttachment'
  | 'onToggleRecording'
>;

function MediaDrawer({
  draft,
  isRecording,
  selectedEntry,
  onImageFiles,
  onRemoveDraftAttachment,
  onToggleRecording,
}: MediaDrawerProps) {
  return (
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
              onClick={() => onRemoveDraftAttachment(attachment.id)}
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
  );
}

type AiDrawerProps = Pick<
  UtilityDrawerProps,
  'canAnalyzeEntry' | 'isAnalyzingEntry' | 'isConfigured' | 'selectedEntry' | 'sessionEmail' | 'onAnalyzeEntry'
>;

function AiDrawer({
  canAnalyzeEntry,
  isAnalyzingEntry,
  isConfigured,
  selectedEntry,
  sessionEmail,
  onAnalyzeEntry,
}: AiDrawerProps) {
  return (
    <aside className="ai-panel drawer-card">
      <div className="ai-icon">
        <Bot size={22} />
      </div>
      <h3>Entry intelligence</h3>
      <p>
        Generate a summary, suggested tags, detected mood, and a search embedding for the selected entry.
      </p>
      <div className={`ai-status-pill ${selectedEntry?.aiStatus ?? 'idle'}`}>
        {selectedEntry?.aiStatus ?? 'idle'}
      </div>
      <button className="ai-query" type="button" onClick={onAnalyzeEntry} disabled={!canAnalyzeEntry}>
        <Sparkles size={17} />
        {isAnalyzingEntry || selectedEntry?.aiStatus === 'processing' ? 'Analyzing' : 'Analyze entry'}
      </button>
      {!sessionEmail && isConfigured ? (
        <p className="ai-panel-note">Sign in before running AI analysis.</p>
      ) : null}
    </aside>
  );
}
