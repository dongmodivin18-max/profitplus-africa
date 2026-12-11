-- ProfitPlus Africa: identifiants publics séquentiels des utilisateurs
-- À exécuter une seule fois dans SQL Editor du BON projet Supabase.

begin;

create sequence if not exists public.profiles_user_code_seq;

alter table public.profiles
  add column if not exists user_code text;

-- Attribuer un code aux profils existants, dans l'ordre de leur création.
with numbered as (
  select id, row_number() over (order by created_at nulls first, id) as n
  from public.profiles
  where user_code is null
)
update public.profiles as p
set user_code = 'udd' || lpad(numbered.n::text, 5, '0')
from numbered
where p.id = numbered.id;

-- Reprendre la séquence après le dernier numéro déjà attribué.
select setval(
  'public.profiles_user_code_seq',
  greatest(coalesce((
    select max(substring(user_code from 4)::bigint)
    from public.profiles
    where user_code ~ '^udd[0-9]+$'
  ), 0), 1),
  coalesce((
    select max(substring(user_code from 4)::bigint)
    from public.profiles
    where user_code ~ '^udd[0-9]+$'
  ), 0) > 0
);

alter table public.profiles
  alter column user_code
  set default ('udd' || lpad(nextval('public.profiles_user_code_seq')::text, 5, '0'));

alter table public.profiles
  alter column user_code set not null;

create unique index if not exists profiles_user_code_uidx
  on public.profiles (user_code);

alter sequence public.profiles_user_code_seq
  owned by public.profiles.user_code;

commit;
