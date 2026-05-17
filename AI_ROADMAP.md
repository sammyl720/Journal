# AI Roadmap

This roadmap tracks planned AI features for the Journal app. The guiding principle is to keep private journal data server-side and call AI services only through trusted backend code, not directly from the browser.

## Phase 1: Entry Intelligence

- [x] Add Supabase Edge Function: `process-entry-ai`
- [x] Add OpenAI server-side integration through the Edge Function
- [x] Generate `ai_summary` for saved entries
- [x] Generate suggested tags for saved entries
- [x] Generate detected mood for saved entries
- [x] Store entry embeddings in `journal_entries.embedding`
- [x] Add UI state for AI processing: idle, processing, complete, failed
- [x] Add manual `Analyze entry` action in the editor

## Phase 2: Semantic Search

- [ ] Add query embedding generation
- [ ] Use `match_journal_entries` RPC for vector search
- [ ] Combine semantic results with existing keyword filtering
- [ ] Show matched entries with relevance context
- [ ] Add empty/error states for AI search

## Phase 3: Ask My Journal

- [ ] Add Supabase Edge Function: `query-journal`
- [ ] Retrieve relevant entries using semantic search
- [ ] Ask the model to answer only from retrieved journal entries
- [ ] Return cited entry IDs with answers
- [ ] Add chat-style UI panel
- [ ] Add privacy copy explaining how entries are used for answers

## Phase 4: Voice Intelligence

- [ ] Add audio transcription for voice notes
- [ ] Store transcription in `journal_attachments.transcription`
- [ ] Include transcriptions in entry summaries
- [ ] Include transcriptions in semantic search
- [ ] Show transcript preview beside audio attachments

## Phase 5: Reflections And Insights

- [ ] Add weekly reflection generation
- [ ] Add monthly reflection generation
- [ ] Identify recurring themes
- [ ] Identify mood trends
- [ ] Highlight unresolved questions or repeated concerns
- [ ] Add insights view with date filters

## Phase 6: Privacy And Controls

- [ ] Add per-entry `exclude_from_ai` setting
- [ ] Add global AI enable/disable setting
- [ ] Add clear AI data-use copy in settings
- [ ] Add audit fields for last AI processing time
- [ ] Add retry controls for failed AI jobs

## Data Model Notes

Existing AI-ready fields:

- `journal_entries.ai_summary`
- `journal_entries.ai_tags`
- `journal_entries.detected_mood`
- `journal_entries.ai_status`
- `journal_entries.ai_error`
- `journal_entries.ai_processed_at`
- `journal_entries.exclude_from_ai`
- `journal_entries.embedding`
- `journal_attachments.transcription`

Likely future fields:

- `journal_entries.ai_title_suggestion text`
- `journal_entries.ai_reflection_questions text[]`

## Recommended First Task

Build Phase 1 around a manual `Analyze entry` button before automatic background processing. This keeps costs and privacy behavior explicit while the AI pipeline is still new.
