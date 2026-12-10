-- ============================================================
-- Carreau Chinois Online · mise à jour 006 : règles du morpion
-- À coller dans Supabase > SQL Editor APRÈS 005_voix.sql, puis "Run".
-- (On peut le relancer sans risque.)
--  1. Grille de 9 cases : l'hôte joue les X (1), l'invité les O (2).
--  2. Chacun place son symbole à son tour dans une case libre.
--  3. Trois symboles alignés : victoire immédiate.
--  4. Les 9 cases remplies sans alignement : match nul.
-- ============================================================

create or replace function public.play_move(p_game uuid, p_from int, p_to int)
returns public.games language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  r public.rooms;
  me smallint;
  b text;
  placed int[];
  lines int[][] := array[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  won boolean := false;
  is_full boolean;
  i int;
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

  if p_from is not null then raise exception 'Au morpion, on place un symbole dans une case libre'; end if;
  if p_to is null or p_to < 0 or p_to > 8 then raise exception 'Case invalide'; end if;
  if substr(b, p_to + 1, 1) <> '0' then raise exception 'Case déjà prise'; end if;

  b := overlay(b placing me::text from p_to + 1 for 1);
  placed[me] := placed[me] + 1;

  for i in 1 .. array_length(lines, 1) loop
    if substr(b, lines[i][1] + 1, 1) = me::text
       and substr(b, lines[i][2] + 1, 1) = me::text
       and substr(b, lines[i][3] + 1, 1) = me::text then
      won := true;
    end if;
  end loop;
  is_full := position('0' in b) = 0;   -- les 9 cases sont remplies

  insert into public.moves (game_id, player_id, move_data)
    values (g.id, auth.uid(), jsonb_build_object('from', null, 'to', p_to));

  update public.games set
    board_state = jsonb_build_object('board', b, 'placed', to_jsonb(placed), 'moves', 0),
    current_turn = case when me = 1 then 2 else 1 end,
    game_status = case when won then 'won' when is_full then 'draw' else 'playing' end,
    winner_id = case when won then auth.uid() else null end,
    updated_at = now()
  where id = g.id
  returning * into g;

  if won then
    insert into public.game_results (game_id, winner_id, loser_id)
      values (g.id, auth.uid(), case when me = 1 then r.guest_id else r.host_id end);
  elsif is_full then
    insert into public.game_results (game_id, winner_id, loser_id) values (g.id, null, null);
  end if;

  return g;
end $$;

revoke all on function public.play_move(uuid, int, int) from public, anon;
grant execute on function public.play_move(uuid, int, int) to authenticated;
