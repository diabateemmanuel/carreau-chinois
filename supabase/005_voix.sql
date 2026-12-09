-- ============================================================
-- Carreau Chinois Online · mise à jour 005 : chat vocal fiable
-- À coller dans Supabase > SQL Editor APRÈS 004_regles.sql, puis "Run".
-- (On peut le relancer sans risque.)
-- La mise en relation vocale (pas la voix elle-même) passe par cette petite table :
-- elle marche même si les canaux temps réel privés ne sont pas disponibles.
-- La voix, elle, va directement d'un joueur à l'autre et n'est jamais stockée.
-- ============================================================

create table if not exists public.voice_signals (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender uuid not null references auth.users (id),
  payload jsonb not null check (pg_column_size(payload) < 24000),
  created_at timestamptz not null default now()
);
create index if not exists voice_signals_room_idx on public.voice_signals (room_id, id);

alter table public.voice_signals enable row level security;

-- Lecture : seulement les 2 joueurs de la salle. Aucune écriture directe (fonction send_voice).
drop policy if exists "voix : lecture par les joueurs" on public.voice_signals;
create policy "voix : lecture par les joueurs" on public.voice_signals for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_id and auth.uid() in (r.host_id, r.guest_id)));

-- Envoyer un signal vocal (offre, réponse, candidat réseau, fin d'appel).
create or replace function public.send_voice(p_room uuid, p_payload jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from public.rooms where id = p_room;
  if not found or auth.uid() not in (r.host_id, coalesce(r.guest_id, r.host_id)) then
    raise exception 'Salle indisponible';
  end if;
  if jsonb_typeof(p_payload) <> 'object' or pg_column_size(p_payload) >= 24000
     or (p_payload->>'kind') not in ('description', 'candidate', 'bye') then
    raise exception 'Signal invalide';
  end if;
  perform private.check_rate('voice', 300, interval '1 minute');

  -- Ménage : les signaux de plus de 2 minutes ne servent plus.
  delete from public.voice_signals where created_at < now() - interval '2 minutes';
  insert into public.voice_signals (room_id, sender, payload) values (p_room, auth.uid(), p_payload);
end $$;

revoke all on function public.send_voice(uuid, jsonb) from public, anon;
grant execute on function public.send_voice(uuid, jsonb) to authenticated;

-- Temps réel sur cette table (les règles de lecture ci-dessus s'appliquent).
do $$
begin
  alter publication supabase_realtime add table public.voice_signals;
exception when duplicate_object then null;
end $$;
