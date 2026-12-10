-- ============================================================
-- Carreau Chinois Online · mise à jour 007 : réactions rapides
-- À coller dans Supabase > SQL Editor APRÈS 006_morpion.sql, puis "Run".
-- (On peut le relancer sans risque.)
-- Pendant une partie en ligne, chaque joueur peut envoyer une réaction
-- choisie dans une liste fixe (aucun texte libre : pas d'insultes ni de liens).
-- ============================================================

create table if not exists public.reactions (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender uuid not null references auth.users (id),
  code text not null check (code in ('gg', 'nice', 'think', 'again', 'hello', 'oops', 'laugh', 'fire')),
  created_at timestamptz not null default now()
);
create index if not exists reactions_room_idx on public.reactions (room_id, id);

alter table public.reactions enable row level security;

drop policy if exists "réactions : lecture par les joueurs" on public.reactions;
create policy "réactions : lecture par les joueurs" on public.reactions for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_id and auth.uid() in (r.host_id, r.guest_id)));

-- Envoyer une réaction (liste fixe, 12 par minute au maximum).
create or replace function public.send_reaction(p_room uuid, p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from public.rooms where id = p_room;
  if not found or r.guest_id is null or auth.uid() not in (r.host_id, r.guest_id) then
    raise exception 'Salle indisponible';
  end if;
  if p_code is null or p_code not in ('gg', 'nice', 'think', 'again', 'hello', 'oops', 'laugh', 'fire') then
    raise exception 'Réaction inconnue';
  end if;
  perform private.check_rate('reaction', 12, interval '1 minute');
  delete from public.reactions where created_at < now() - interval '10 minutes';
  insert into public.reactions (room_id, sender, code) values (p_room, auth.uid(), p_code);
end $$;

revoke all on function public.send_reaction(uuid, text) from public, anon;
grant execute on function public.send_reaction(uuid, text) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.reactions;
exception when duplicate_object then null;
end $$;
