-- ============================================================
-- Carreau Chinois Online · mise à jour 002
-- À coller dans Supabase > SQL Editor APRÈS schema.sql, puis "Run".
-- (On peut le relancer sans risque.)
--  1. new_game : enchaîner les parties dans la même salle (match en 10 parties).
--  2. play_move : match nul si la partie tourne en rond (position déjà vue),
--     comme dans le mode local.
-- ============================================================

-- Nouvelle partie dans la salle. Si une partie est déjà en cours, on la renvoie
-- (les 2 joueurs peuvent appuyer en même temps sans créer 2 parties).
-- Les joueurs commencent chacun leur tour : partie 1 = hôte, partie 2 = invité, etc.
create or replace function public.new_game(p_room uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  g_id uuid;
  n int;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from public.rooms where id = p_room for update;
  if not found or auth.uid() not in (r.host_id, coalesce(r.guest_id, r.host_id)) or r.guest_id is null then
    raise exception 'Salle indisponible';
  end if;

  select id into g_id from public.games where room_id = r.id and game_status = 'playing' limit 1;
  if g_id is not null then return g_id; end if;

  select count(*) into n from public.games where room_id = r.id;
  insert into public.games (room_id, current_turn) values (r.id, case when n % 2 = 0 then 1 else 2 end)
    returning id into g_id;
  return g_id;
end $$;

-- Jouer un coup (remplace la version de schema.sql).
create or replace function public.play_move(p_game uuid, p_from int, p_to int)
returns public.games language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  r public.rooms;
  me smallint;
  b text;
  placed int[];
  moves int;
  seen jsonb;
  pos text;
  is_placement boolean;
  edges int[][] := array[[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[0,3],[3,6],[1,4],[4,7],[2,5],[5,8],[0,4],[4,8],[2,4],[4,6]];
  lines int[][] := array[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  adjacent boolean := false;
  won boolean := false;
  repeated boolean := false;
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
  seen   := coalesce(g.board_state->'seen', '[]'::jsonb);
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

  -- Position déjà vue (phase de déplacement) = ça tourne en rond = match nul.
  if not won and not (placed[1] < 3 or placed[2] < 3) then
    pos := b || ':' || (case when me = 1 then 2 else 1 end)::text;
    repeated := seen ? pos;
    seen := seen || to_jsonb(pos);
  end if;

  insert into public.moves (game_id, player_id, move_data)
    values (g.id, auth.uid(), jsonb_build_object('from', p_from, 'to', p_to));

  update public.games set
    board_state = jsonb_build_object('board', b, 'placed', to_jsonb(placed), 'moves', moves, 'seen', seen),
    current_turn = case when me = 1 then 2 else 1 end,
    game_status = case when won then 'won' when repeated or moves >= max_moves then 'draw' else 'playing' end,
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

revoke all on function public.new_game(uuid) from public, anon;
revoke all on function public.play_move(uuid, int, int) from public, anon;
grant execute on function public.new_game(uuid) to authenticated;
grant execute on function public.play_move(uuid, int, int) to authenticated;
