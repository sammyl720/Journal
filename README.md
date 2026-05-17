# Journal

A TypeScript journal application with full Markdown editing, image attachments, voice notes, and Supabase-backed persistence. The data model is designed to support later AI features such as semantic search, summarization, and natural-language querying.

## Run locally

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and add your Supabase project URL and publishable key.

## Supabase setup

Run the SQL in `supabase/schema.sql` from the Supabase SQL editor. It creates the journal tables, row-level security policies, the public `journal-attachments` storage bucket with per-user upload policies, and the optional email allowlist table/hooks for invite-only auth.

To enable invite-only auth, add allowed emails to `public.allowed_login_emails`, then enable these hooks in the Supabase Dashboard under Authentication > Hooks:

- Before User Created: `public.hook_restrict_signup_by_email_whitelist`
- Custom Access Token: `public.hook_restrict_login_by_email_whitelist`

## AI setup

Phase 1 AI analysis runs through the Supabase Edge Function in `supabase/functions/process-entry-ai`.
Semantic search runs through `supabase/functions/semantic-search`.

Deploy the functions and set the OpenAI secret:

```bash
supabase functions deploy process-entry-ai
supabase functions deploy semantic-search
supabase secrets set OPENAI_API_KEY=your-openai-api-key
```

Optional model overrides:

```bash
supabase secrets set OPENAI_ANALYSIS_MODEL=gpt-4.1-mini
supabase secrets set OPENAI_EMBEDDING_MODEL=text-embedding-3-small
```

The app works in a local demo mode when Supabase variables are missing, but entries and files are stored only in browser memory in that mode.
