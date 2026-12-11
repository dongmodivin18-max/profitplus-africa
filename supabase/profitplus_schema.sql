-- ProfitPlus Africa: profils commerçants et opérations
-- À exécuter une seule fois dans le SQL Editor du BON projet Supabase.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  business_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists role text not null default 'user';

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 160),
  kind text not null check (kind in ('Vente', 'Dépense')),
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_created_idx
  on public.transactions (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users read own transactions" on public.transactions;
create policy "Users read own transactions" on public.transactions
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add own transactions" on public.transactions;
create policy "Users add own transactions" on public.transactions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own transactions" on public.transactions;
create policy "Users update own transactions" on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own transactions" on public.transactions;
create policy "Users delete own transactions" on public.transactions
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;

-- Crée automatiquement le profil lorsqu'un compte Auth est créé.
create or replace function public.handle_new_profitplus_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, business_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'business_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_profitplus_user() from public, anon, authenticated;

drop trigger if exists on_profitplus_auth_user_created on auth.users;
create trigger on_profitplus_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_profitplus_user();


-- Helper SECURITY DEFINER to check admin role without RLS recursion.
create or replace function public.is_profitplus_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_profitplus_admin() from public, anon;
grant execute on function public.is_profitplus_admin() to authenticated;

drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles
  for select to authenticated using (public.is_profitplus_admin());

drop policy if exists "Admins read all transactions" on public.transactions;
create policy "Admins read all transactions" on public.transactions
  for select to authenticated using (public.is_profitplus_admin());

-- IMPORTANT: Promote the owner account manually in Supabase SQL Editor after
-- registering that account. Replace the email with the owner's exact login:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'OWNER_EMAIL_HERE');


-- Prevent a normal account from changing its own role through the public API.
-- Profile editing can be re-enabled later with column-level grants for safe fields only.
revoke update on public.profiles from authenticated;
