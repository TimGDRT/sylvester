-- Silvester-App: Tabelle für die gemeinsamen Daten.
-- In Supabase unter "SQL Editor" → "New query" einfügen und auf "Run" klicken.

create table if not exists public.silvester_items (
  party      text        not null,
  id         text        not null,
  kind       text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (party, id)
);

alter table public.silvester_items enable row level security;

-- Jeder mit dem Link darf lesen und schreiben (gedacht für eine private Party-App).
-- Gelöscht wird in der App nur "weich" (Markierung), deshalb gibt es keine Delete-Regel.
drop policy if exists "silvester lesen" on public.silvester_items;
drop policy if exists "silvester anlegen" on public.silvester_items;
drop policy if exists "silvester aendern" on public.silvester_items;

create policy "silvester lesen"   on public.silvester_items for select to anon, authenticated using (true);
create policy "silvester anlegen" on public.silvester_items for insert to anon, authenticated with check (true);
create policy "silvester aendern" on public.silvester_items for update to anon, authenticated using (true) with check (true);

-- Live-Updates einschalten, damit alle Änderungen sofort sehen
alter publication supabase_realtime add table public.silvester_items;
