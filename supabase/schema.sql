-- ============================================================
-- Carreau Chinois Online · base de données Supabase
-- À coller dans Supabase > SQL Editor, puis "Run".
-- Tables du cahier des charges (§9) + sécurité RLS (§10)
-- + fonction play_move qui valide chaque coup CÔTÉ SERVEUR.
-- ============================================================

-- gen_random_bytes (codes de salle aléatoires). Déjà présent sur Supabase.
create extension if not exists pgcrypto with schema extensions;

-- ---------- Profils ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (char_length(username) between 2 and 20),
  avatar_url text,
  created_at timestamptz not null default now()
);

-- ---------- Salles ----------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-Z2-9]{6}$'),
  host_id uuid not null references auth.users (id),
  guest_id uuid references auth.users (id),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  created_at timestamptz not null default now()
);

-- ---------- Parties ----------
-- board_state = {"board":"000000000","placed":[0,0],"moves":0}
--   board : 9 caractères, 0 = vide, 1 = joueur hôte (noir), 2 = invité (bois)
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  current_turn smallint not null default 1 check (current_turn in (1, 2)),
  board_state jsonb not null default '{"board":"000000000","placed":[0,0],"moves":0}',
  game_status text not null default 'playing' check (game_status in ('playing', 'won', 'draw')),
  winner_id uuid references auth.users (id),
  updated_at timestamptz not null default now()
);

-- ---------- Coups ----------
create table if not exists public.moves (
  id bigint generated always as identity primary key,
  game_id uuid not null references public.games (id) on delete cascade,
  player_id uuid not null references auth.users (id),
  move_data jsonb not null,          -- {"from":null|0..8,"to":0..8}
  created_at timestamptz not null default now()
);

-- ---------- Résultats ----------
create table if not exists public.game_results (
  id bigint generated always as identity primary key,
  game_id uuid not null unique references public.games (id) on delete cascade,
  winner_id uuid references auth.users (id),
  loser_id uuid references auth.users (id),
  completed_at timestamptz not null default now()
);

create index if not exists games_room_idx on public.games (room_id);
create index if not exists moves_game_idx on public.moves (game_id);

-- ============================================================
-- Sécurité (RLS)
-- ============================================================
alter table public.profiles     enable row level security;
alter table public.rooms        enable row level security;
alter table public.games        enable row level security;
alter table public.moves        enable row level security;
alter table public.game_results enable row level security;

-- Profils : lisibles par tous les connectés, modifiables par leur propriétaire.
create policy "profils lisibles" on public.profiles for select to authenticated using (true);
create policy "mon profil insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "mon profil update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Salles : visibles par leurs 2 joueurs. Les salles en attente sont trouvables par code (via join_room).
create policy "salle visible par ses joueurs" on public.rooms for select to authenticated
  using (auth.uid() in (host_id, guest_id));
-- Pas d'insertion directe : une salle se crée uniquement avec create_room()
-- (code tiré au hasard par le serveur, anciennes salles en attente nettoyées).

-- Parties, coups, résultats : lecture seule pour les joueurs de la salle.
-- Aucune écriture directe : tout passe par les fonctions ci-dessous.
create policy "partie visible" on public.games for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_id and auth.uid() in (r.host_id, r.guest_id)));
create policy "coups visibles" on public.moves for select to authenticated
  using (exists (select 1 from public.games g join public.rooms r on r.id = g.room_id
                 where g.id = game_id and auth.uid() in (r.host_id, r.guest_id)));
create policy "résultats visibles" on public.game_results for select to authenticated
  using (exists (select 1 from public.games g join public.rooms r on r.id = g.room_id
                 where g.id = game_id and auth.uid() in (r.host_id, r.guest_id)));

-- ============================================================
-- Fonctions
-- ============================================================

-- Créer une salle. Le code (6 caractères parmi 32) est tiré au hasard côté serveur.
-- Chaque joueur garde au plus 1 salle en attente : les précédentes sont supprimées.
create or replace function public.create_room()
returns text language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  bytes bytea;
  i int;
  tries int := 0;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  delete from public.rooms where host_id = auth.uid() and status = 'waiting';
  loop
    bytes := extensions.gen_random_bytes(6);
    code := '';
    for i in 0 .. 5 loop
      code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    end loop;
    begin
      insert into public.rooms (room_code, host_id) values (code, auth.uid());
      return code;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 10 then raise exception 'Réessaie dans un instant'; end if;
    end;
  end loop;
end $$;

-- Rejoindre une salle avec son code (le 2e joueur). Démarre la partie.
create or replace function public.join_room(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  g_id uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from public.rooms where room_code = upper(p_code) for update;
  -- Même message dans tous les cas d'échec : on ne révèle pas si un code existe.
  if not found
     or r.host_id = auth.uid()
     or (r.guest_id is not null and r.guest_id <> auth.uid())
     or r.status = 'finished'
     or (r.status = 'playing' and r.guest_id is distinct from auth.uid()) then
    raise exception 'Code invalide ou salle indisponible';
  end if;

  update public.rooms set guest_id = auth.uid(), status = 'playing' where id = r.id;
  select id into g_id from public.games where room_id = r.id and game_status = 'playing' limit 1;
  if g_id is null then
    insert into public.games (room_id) values (r.id) returning id into g_id;
  end if;
  return g_id;
end $$;

-- Jouer un coup. Vérifie : identité, tour, règles (pose, voisinage, alignement).
create or replace function public.play_move(p_game uuid, p_from int, p_to int)
returns public.games language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  r public.rooms;
  me smallint;
  b text;
  placed int[];
  moves int;
  is_placement boolean;
  edges int[][] := array[[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[0,3],[3,6],[1,4],[4,7],[2,5],[5,8],[0,4],[4,8],[2,4],[4,6]];
  lines int[][] := array[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  adjacent boolean := false;
  won boolean := false;
  i int;
  max_moves constant int := 30;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into g from public.games where id = p_game for update;
  if not found then raise exception 'Partie introuvable'; end if;
  if g.game_status <> 'playing' then raise exception 'Partie terminée'; end if;

  select * into r from public.rooms where id = g.room_id;
  me := case auth.uid() when r.host_id then 1 when r.guest_id then 2 else null end;
  if me is null then raise exception 'Tu ne joues pas dans cette partie'; end if;
  if g.current_turn <> me then raise exception 'Ce n''est pas ton tour'; end if;

  b      := g.board_state->>'board';
  placed := array[(g.board_state->'placed'->>0)::int, (g.board_state->'placed'->>1)::int];
  moves  := coalesce((g.board_state->>'moves')::int, 0);
  if p_to is null or p_to < 0 or p_to > 8 then raise exception 'Point invalide'; end if;
  if substr(b, p_to + 1, 1) <> '0' then raise exception 'Point occupé'; end if;

  is_placement := placed[1] < 3 or placed[2] < 3;

  if is_placement then
    if p_from is not null then raise exception 'Il faut d''abord poser tous les pions'; end if;
    if placed[1] + placed[2] = 0 and p_to = 4 then raise exception 'Premier pion interdit au centre'; end if;
    b := overlay(b placing me::text from p_to + 1 for 1);
    placed[me] := placed[me] + 1;
  else
    if p_from is null or p_from < 0 or p_from > 8 then raise exception 'Choisis un pion'; end if;
    if substr(b, p_from + 1, 1) <> me::text then raise exception 'Ce pion n''est pas à toi'; end if;
    for i in 1 .. array_length(edges, 1) loop
      if (edges[i][1] = p_from and edges[i][2] = p_to) or (edges[i][2] = p_from and edges[i][1] = p_to) then
        adjacent := true;
      end if;
    end loop;
    if not adjacent then raise exception 'Déplacement interdit : points non voisins'; end if;
    b := overlay(b placing '0' from p_from + 1 for 1);
    b := overlay(b placing me::text from p_to + 1 for 1);
    moves := moves + 1;
  end if;

  for i in 1 .. array_length(lines, 1) loop
    if substr(b, lines[i][1] + 1, 1) = me::text
       and substr(b, lines[i][2] + 1, 1) = me::text
       and substr(b, lines[i][3] + 1, 1) = me::text then
      won := true;
    end if;
  end loop;

  insert into public.moves (game_id, player_id, move_data)
    values (g.id, auth.uid(), jsonb_build_object('from', p_from, 'to', p_to));

  update public.games set
    board_state = jsonb_build_object('board', b, 'placed', to_jsonb(placed), 'moves', moves),
    current_turn = case when me = 1 then 2 else 1 end,
    game_status = case when won then 'won' when moves >= max_moves then 'draw' else 'playing' end,
    winner_id = case when won then auth.uid() else null end,
    updated_at = now()
  where id = g.id
  returning * into g;

  if won then
    insert into public.game_results (game_id, winner_id, loser_id)
      values (g.id, auth.uid(), case when me = 1 then r.guest_id else r.host_id end);
  elsif g.game_status = 'draw' then
    insert into public.game_results (game_id, winner_id, loser_id) values (g.id, null, null);
  end if;

  return g;
end $$;

-- Seuls les joueurs connectés peuvent appeler ces fonctions (pas les visiteurs anonymes "anon").
revoke all on function public.create_room() from public, anon;
revoke all on function public.join_room(text) from public, anon;
revoke all on function public.play_move(uuid, int, int) from public, anon;
grant execute on function public.create_room() to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.play_move(uuid, int, int) to authenticated;

-- Temps réel : les 2 joueurs reçoivent chaque changement de partie.
alter publication supabase_realtime add table public.games;
alter publication supabase_realtime add table public.rooms;
