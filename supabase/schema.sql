create extension if not exists vector;

create table if not exists journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  content_markdown text not null,
  mood text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ai_summary text,
  embedding vector(1536)
);

create table if not exists journal_attachments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references journal_entries(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('image', 'audio')),
  file_name text not null,
  storage_path text not null,
  public_url text,
  mime_type text,
  size_bytes bigint,
  duration_seconds numeric,
  transcription text,
  created_at timestamptz not null default now()
);

create index if not exists journal_entries_user_created_idx
  on journal_entries (user_id, created_at desc);

create index if not exists journal_entries_tags_idx
  on journal_entries using gin (tags);

create index if not exists journal_entries_embedding_idx
  on journal_entries using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

alter table journal_entries enable row level security;
alter table journal_attachments enable row level security;

drop policy if exists "Users can read own entries" on journal_entries;
create policy "Users can read own entries"
  on journal_entries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own entries" on journal_entries;
create policy "Users can insert own entries"
  on journal_entries for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own entries" on journal_entries;
create policy "Users can update own entries"
  on journal_entries for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own entries" on journal_entries;
create policy "Users can delete own entries"
  on journal_entries for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can read own attachments" on journal_attachments;
create policy "Users can read own attachments"
  on journal_attachments for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own attachments" on journal_attachments;
create policy "Users can insert own attachments"
  on journal_attachments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own attachments" on journal_attachments;
create policy "Users can delete own attachments"
  on journal_attachments for delete
  using (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('journal-attachments', 'journal-attachments', true)
on conflict (id) do update set public = true;

drop policy if exists "Users can read own journal files" on storage.objects;
create policy "Users can read own journal files"
  on storage.objects for select
  using (
    bucket_id = 'journal-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can upload own journal files" on storage.objects;
create policy "Users can upload own journal files"
  on storage.objects for insert
  with check (
    bucket_id = 'journal-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update own journal files" on storage.objects;
create policy "Users can update own journal files"
  on storage.objects for update
  using (
    bucket_id = 'journal-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'journal-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can delete own journal files" on storage.objects;
create policy "Users can delete own journal files"
  on storage.objects for delete
  using (
    bucket_id = 'journal-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create or replace function match_journal_entries(
  query_embedding vector(1536),
  match_count int default 10
)
returns table (
  id uuid,
  title text,
  content_markdown text,
  ai_summary text,
  similarity float
)
language sql stable
as $$
  select
    journal_entries.id,
    journal_entries.title,
    journal_entries.content_markdown,
    journal_entries.ai_summary,
    1 - (journal_entries.embedding <=> query_embedding) as similarity
  from journal_entries
  where journal_entries.user_id = auth.uid()
    and journal_entries.embedding is not null
  order by journal_entries.embedding <=> query_embedding
  limit match_count;
$$;
