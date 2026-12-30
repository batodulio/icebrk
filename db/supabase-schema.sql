-- ============================================================================
-- IceBrk — Supabase Postgres schema
--
-- Run all at once in the Supabase dashboard: SQL Editor -> New query -> paste
-- this file -> Run. It works on an empty project and on one that ran any
-- earlier version of this file, and it is safe to re-run. Accounts, saved
-- setups, and pictures are kept.
--
-- The browser never talks to Supabase's database. The API in server/app.js
-- does, with the project's secret key, which bypasses Row Level Security. RLS
-- is still switched on below with no policies, and the public roles lose their
-- grants, so Supabase's publishable (anon) key can read and write nothing here.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Host accounts.
--
--    username       lowercase, so "Batman" and "batman" are one account
--    password_hash  salted scrypt, made by the API. The password itself is
--                   never stored and never reaches the database.
--    display_name   what the site greets the host with
--
--    Rows carried over from the earlier Google version (section 5) have no
--    username or password. Deleting a host here deletes their saved setups and
--    pictures too.
-- ---------------------------------------------------------------------------
create table if not exists public.hosts (
  id             uuid         primary key default gen_random_uuid(),
  username       varchar(20)  unique check (username ~ '^[a-z0-9_]{3,20}$'),
  password_hash  text         check (password_hash like 'scrypt$%'),
  display_name   varchar(40)  not null,
  created_at     timestamptz  not null default now(),
  last_login_at  timestamptz  not null default now(),
  constraint hosts_username_with_password check ((username is null) = (password_hash is null))
);

-- ---------------------------------------------------------------------------
-- 2. One table for every game's saved setup. game_id says which game
--    (roulette | jeopardy | bingo | ...), payload holds the setup itself:
--    names, questions, boards, timers, color theme.
-- ---------------------------------------------------------------------------
create table if not exists public.game_settings (
  user_id     uuid        not null constraint game_settings_host_fkey references public.hosts (id) on delete cascade,
  game_id     varchar(32) not null,
  payload     jsonb       not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, game_id)
);

-- ---------------------------------------------------------------------------
-- 3. Pictures on Jeopardy clues ("guess the brand").
--
--    The board JSON in game_settings stores only a short /api/images/<id>
--    link, so autosave stays small; the bytes live here. The browser resizes
--    each picture to at most 1024px before upload, and the API caps a file at
--    300 KB and a host at 150 pictures.
-- ---------------------------------------------------------------------------
create table if not exists public.clue_images (
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null constraint clue_images_host_fkey references public.hosts (id) on delete cascade,
  content_type  varchar(32) not null
                check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')),
  data          bytea       not null,
  created_at    timestamptz not null default now()
);

-- Counting a host's pictures for the 150 cap reads by user_id.
create index if not exists clue_images_user_id_idx on public.clue_images (user_id);

-- ---------------------------------------------------------------------------
-- 4. Brkout Rooms: the 4-character rooms players join from their phones.
--
--    rooms         one per open room. state is what the host's screen is
--                  showing, trimmed to what players may see.
--    room_players  one per phone. profile lasts the whole room (a Jeopardy
--                  team, a two-truths story); answer is the latest vote, buzz,
--                  or claim, stamped by the server.
--
--    Hosts and players each hold a random key. Only its SHA-256 is stored. The
--    API deletes rooms once they expire, 12 hours after opening, and their
--    players go with them.
-- ---------------------------------------------------------------------------
create table if not exists public.rooms (
  id             uuid        primary key default gen_random_uuid(),
  code           varchar(4)  not null unique check (code ~ '^[A-Z2-9]{4}$'),
  host_key_hash  char(64)    not null,
  state          jsonb       not null,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '12 hours'
);
create index if not exists rooms_expires_at_idx on public.rooms (expires_at);

create table if not exists public.room_players (
  id           uuid        primary key default gen_random_uuid(),
  room_id      uuid        not null references public.rooms (id) on delete cascade,
  key_hash     char(64)    not null unique,
  name         varchar(20) not null,
  profile      jsonb,
  answer       jsonb,
  answered_at  timestamptz,
  joined_at    timestamptz not null default now()
);
-- One "Ana" per room, whatever the capitals. Also serves lookups by room.
create unique index if not exists room_players_name_idx on public.room_players (room_id, lower(name));

-- ---------------------------------------------------------------------------
-- 5. Upgrade from the Google-only version, where both tables pointed at
--    auth.users. Copies those hosts into public.hosts under the same id, then
--    points the tables at it. On a new project this finds nothing to do.
-- ---------------------------------------------------------------------------
do $$
declare
  old_fk record;
begin
  for old_fk in
    select conrelid::regclass as tbl, conname
      from pg_constraint
     where contype = 'f'
       and confrelid = 'auth.users'::regclass
       and conrelid in ('public.game_settings'::regclass, 'public.clue_images'::regclass)
  loop
    insert into public.hosts (id, display_name)
    select u.id,
           left(split_part(coalesce(
             nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
             nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
             nullif(split_part(u.email, '@', 1), ''),
             'Host'), ' ', 1), 40)
      from auth.users u
    on conflict (id) do nothing;

    execute format('alter table %s drop constraint %I', old_fk.tbl, old_fk.conname);
    execute format(
      'alter table %s add constraint %I foreign key (user_id) references public.hosts (id) on delete cascade',
      old_fk.tbl,
      case when old_fk.tbl = 'public.game_settings'::regclass then 'game_settings_host_fkey' else 'clue_images_host_fkey' end);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- 6. Lock the tables to the server.
--
--    RLS on with no policies denies the anon and authenticated roles every
--    row. Revoking their grants as well keeps the tables out of the public
--    Data API entirely. service_role (the secret key) bypasses RLS and keeps
--    the grants it needs.
-- ---------------------------------------------------------------------------
alter table public.hosts         enable row level security;
alter table public.game_settings enable row level security;
alter table public.clue_images   enable row level security;
alter table public.rooms         enable row level security;
alter table public.room_players  enable row level security;

revoke all on public.hosts, public.game_settings, public.clue_images, public.rooms, public.room_players
  from anon, authenticated;
grant select, insert, update, delete on public.hosts, public.game_settings, public.clue_images, public.rooms, public.room_players
  to service_role;

commit;

-- Tell Supabase's Data API about the new tables straight away.
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- Check: this should list clue_images, game_settings, hosts, room_players, and
-- rooms, each with rls_on = true and public_grants = 0.
-- ---------------------------------------------------------------------------
select c.relname as table_name,
       c.relrowsecurity as rls_on,
       (select count(*) from information_schema.role_table_grants g
         where g.table_schema = 'public' and g.table_name = c.relname
           and g.grantee in ('anon', 'authenticated')) as public_grants
  from pg_class c
 where c.oid in ('public.hosts'::regclass, 'public.game_settings'::regclass, 'public.clue_images'::regclass,
                 'public.rooms'::regclass, 'public.room_players'::regclass)
 order by 1;
