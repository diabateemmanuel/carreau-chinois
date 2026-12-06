-- ============================================================
-- Carreau Chinois Online · mise à jour 003 : sécurité
-- À coller dans Supabase > SQL Editor APRÈS 002_parties.sql, puis "Run".
-- (On peut le relancer sans risque.)
--  1. Limite d'essais : 10 codes testés par minute, 6 salles créées par minute et par joueur.
--  2. Un code refusé ne lève plus d'erreur : l'essai est compté (anti force brute).
--  3. Nettoyage automatique des salles abandonnées.
--  4. Canaux temps réel PRIVÉS : seuls les 2 joueurs d'une salle peuvent s'y abonner.
-- ============================================================

-- ---------- Journal des essais (invisible pour les joueurs) ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.rate_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists rate_events_idx on private.rate_events (user_id, kind, at);

-- Lève une erreur si l'utilisateur a dépassé la limite, sinon enregistre l'essai.
create or replace function private.check_rate(p_kind text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.rate_events where at < now() - interval '1 hour';
  select count(*) into n from private.rate_events
    where user_id = auth.uid() and kind = p_kind and at > now() - p_window;
  if n >= p_max then
    raise exception 'Trop d''essais, attends une minute';
  end if;
  insert into private.rate_events (user_id, kind) values (auth.uid(), p_kind);
end $$;
revoke all on function private.check_rate(text, int, interval) from public, anon, authenticated;

-- ---------- Créer une salle (limité + nettoyage) ----------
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
  perform private.check_rate('create_room', 6, interval '1 minute');

  -- Nettoyage : ses propres salles en attente, et toutes les salles abandonnées.
  delete from public.rooms where host_id = auth.uid() and status = 'waiting';
  delete from public.rooms where status = 'waiting' and created_at < now() - interval '2 hours';
  delete from public.rooms r where r.created_at < now() - interval '7 days'
    and not exists (select 1 from public.games g where g.room_id = r.id and g.updated_at > now() - interval '7 days');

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

-- ---------- Rejoindre une salle (limité, renvoie null si refusé) ----------
create or replace function public.join_room(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms;
  g_id uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  perform private.check_rate('join_room', 10, interval '1 minute');

  if p_code is null or p_code !~ '^[A-Za-z2-9]{6}$' then return null; end if;
  select * into r from public.rooms where room_code = upper(p_code) for update;
  -- Même réponse (null) dans tous les cas de refus : on ne révèle pas si un code existe.
  if not found
     or r.host_id = auth.uid()
     or (r.guest_id is not null and r.guest_id <> auth.uid())
     or r.status = 'finished'
     or (r.status = 'playing' and r.guest_id is distinct from auth.uid()) then
    return null;
  end if;

  update public.rooms set guest_id = auth.uid(), status = 'playing' where id = r.id;
  select id into g_id from public.games where room_id = r.id and game_status = 'playing' limit 1;
  if g_id is null then
    insert into public.games (room_id) values (r.id) returning id into g_id;
  end if;
  return g_id;
end $$;

revoke all on function public.create_room() from public, anon;
revoke all on function public.join_room(text) from public, anon;
grant execute on function public.create_room() to authenticated;
grant execute on function public.join_room(text) to authenticated;

-- ---------- Canaux temps réel privés ----------
-- L'appli s'abonne au canal "room:<id>" en mode privé : Supabase vérifie ces règles.
-- (Supabase active déjà la sécurité RLS sur realtime.messages : on ajoute seulement les règles.)
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "salle : lecture par ses joueurs" on realtime.messages';
    execute 'drop policy if exists "salle : envoi par ses joueurs" on realtime.messages';
    execute $p$
      create policy "salle : lecture par ses joueurs" on realtime.messages
        for select to authenticated
        using (exists (select 1 from public.rooms r
                       where 'room:' || r.id::text = (select realtime.topic())
                         and (select auth.uid()) in (r.host_id, r.guest_id)))
    $p$;
    execute $p$
      create policy "salle : envoi par ses joueurs" on realtime.messages
        for insert to authenticated
        with check (exists (select 1 from public.rooms r
                            where 'room:' || r.id::text = (select realtime.topic())
                              and (select auth.uid()) in (r.host_id, r.guest_id)))
    $p$;
  end if;
exception when insufficient_privilege then
  raise notice 'Règles du temps réel non créées (droits insuffisants) : le reste est appliqué.';
end $$;
