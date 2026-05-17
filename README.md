# Journal

A TypeScript journal application with full Markdown editing, image attachments, voice notes, and Supabase-backed persistence. The data model is designed to support later AI features such as semantic search, summarization, and natural-language querying.

## Run locally

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and add your Supabase project URL and publishable key.

## Supabase setup

Run the SQL in `supabase/schema.sql` from the Supabase SQL editor. It creates the journal tables, row-level security policies, and the public `journal-attachments` storage bucket with per-user upload policies.

The app works in a local demo mode when Supabase variables are missing, but entries and files are stored only in browser memory in that mode.
