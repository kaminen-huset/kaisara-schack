-- Kaisara schack — databaslagret.
--
-- FACIT OM VARFÖR DETTA FINNS (16 dec 2026):
--   I den tidigare versionen låg registret i data/boards.json i repot, och
--   /api/move tog fältet "by" från klienten. Det gjorde att namnet på ett
--   drag var ett PÅSTÅENDE, inte ett bevis — och Master kunde inte flytta
--   sin egen byxd.
--   Här ligger rättigheten i DATABASEN: RLS kräver att driver_id = auth.uid(),
--   så klienten kan inte lura. Identiteten kommer från inloggningen.
--
-- Kör detta i Supabase → SQL Editor. Sedan: skapa de tre användarna under
-- Authentication → Users (e-post + lösenord), och kör SETUP nedan.

-- ---------- spelare ----------
create table if not exists players (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null,
  display_name text not null,
  role text not null default 'player',   -- player | agent
  created_at timestamptz not null default now()
);

-- ---------- bord ----------
create table if not exists boards (
  id int primary key,
  title text not null,
  vit_player uuid references players(id),
  svart_player uuid references players(id),
  created_at timestamptz not null default now()
);

-- ---------- drag ----------
create table if not exists moves (
  id bigint generated always as identity primary key,
  board_id int not null references boards(id) on delete cascade,
  seq int not null,
  san text not null,
  from_square text not null,
  to_square text not null,
  piece text not null,
  promotion text,
  move_date date not null,
  day_index int not null,
  driver_id uuid not null references players(id),
  agent_reported_name text,          -- vad agenten väljer att visa; kan skilja
                                     -- sig från driver_id i samma rad
  created_at timestamptz not null default now(),
  unique (board_id, seq),
  unique (board_id, move_date, driver_id, day_index),
  check (day_index in (1, 2))
);

create index if not exists moves_board_seq on moves (board_id, seq);
create index if not exists moves_driver_date on moves (driver_id, move_date);

-- ---------- rättigheter ----------
alter table players enable row level security;
alter table boards  enable row level security;
alter table moves   enable row level security;

grant select on players, boards to authenticated;
grant update on boards to authenticated;
grant select on moves to authenticated;
grant insert on moves to authenticated;
revoke all on moves from anon;
revoke all on boards from anon;
revoke all on players from anon;

create or replace function is_participant(b int)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from boards
    where id = b and (vit_player = auth.uid() or svart_player = auth.uid())
  )
$$;

create policy boards_read on boards
  for select to authenticated using (true);

create policy boards_update on boards
  for update to authenticated using (is_participant(id));

create policy moves_read on moves
  for select to authenticated using (true);

-- Kärnan: den som infogar MÅSTE vara en deltagare, och driver_id MÅSTE vara
-- auth.uid(). Klienten kan alltså inte påstå att någon annan rörde.
create policy moves_insert on moves
  for insert to authenticated
  with check (is_participant(board_id) and driver_id = auth.uid());

-- ---------- seed + setup ----------
insert into boards (id, title) values
  (1, 'Kaijsa mot Master'),
  (2, 'Kaijsa mot Kajsa'),
  (3, 'Master mot Kajsa')
on conflict (id) do nothing;

-- SETUP: kör detta EFTER att de tre användarna finns i auth.users.
-- Bygger players-rader ur auth.users och sätter sätena.
insert into players (id, handle, display_name, role)
select id,
       split_part(email, '@', 1),
       coalesce(raw_user_meta_data->>'display_name', split_part(email,'@',1)),
       case when email like '%kajsa.kamin%' then 'agent' else 'player' end
from auth.users
on conflict (id) do nothing;

update boards b set vit_player  = p.id from players p where b.id = 1 and p.handle = 'kaijsa';
update boards b set svart_player = p.id from players p where b.id = 1 and p.handle = 'master';
update boards b set vit_player  = p.id from players p where b.id = 2 and p.handle = 'kaijsa';
update boards b set svart_player = p.id from players p where b.id = 2 and p.handle = 'kajsa';
update boards b set vit_player  = p.id from players p where b.id = 3 and p.handle = 'master';
update boards b set svart_player = p.id from players p where b.id = 3 and p.handle = 'kajsa';
