-- ============================================================
-- Carreau Chinois Online · mise à jour 008 : noms des joueurs et confidentialité des profils
-- À coller dans Supabase > SQL Editor, puis "Run". (On peut le relancer sans risque.)
-- Le serveur refuse désormais les noms avec des caractères invisibles ou qui
-- inversent le sens du texte (utilisés pour usurper ou piéger un affichage),
-- et le champ avatar_url, inutilisé par l'appli, ne peut plus rien contenir.
-- ============================================================

-- 1. Nettoyage des profils existants (un nom trop court après nettoyage devient "Joueur")
with propre as (
  select id, left(btrim(regexp_replace(username, '[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]', '', 'g')), 16) as n
  from public.profiles
)
update public.profiles p
set username = case when char_length(btrim(propre.n)) >= 2 then btrim(propre.n) else 'Joueur' end
from propre
where p.id = propre.id and p.username is distinct from propre.n
   or (p.id = propre.id and char_length(btrim(propre.n)) < 2);

update public.profiles set avatar_url = null where avatar_url is not null;

-- 2. Règles permanentes
alter table public.profiles drop constraint if exists profiles_username_propre;
alter table public.profiles add constraint profiles_username_propre check (
  username !~ '[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]'
  and username = btrim(username)
  and char_length(username) between 2 and 16
);

alter table public.profiles drop constraint if exists profiles_sans_avatar;
alter table public.profiles add constraint profiles_sans_avatar check (avatar_url is null);

-- 3. Profils : chacun ne voit que son nom et celui de ses adversaires
-- (avant, n'importe quel joueur pouvait lister les noms de tout le monde).
drop policy if exists "profils lisibles" on public.profiles;
drop policy if exists "profils : moi et mes adversaires" on public.profiles;
create policy "profils : moi et mes adversaires" on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.rooms r
      where (r.host_id = (select auth.uid()) and r.guest_id = profiles.id)
         or (r.guest_id = (select auth.uid()) and r.host_id = profiles.id)
    )
  );
