-- BoromBoutik — notifications sur le téléphone (Web Push)
-- À lancer une seule fois dans Supabase → SQL Editor.
-- Chaque téléphone qui accepte les notifications enregistre ici son « adresse de notification ».

create table if not exists public.push_abonnements (
  endpoint    text primary key,
  p256dh      text not null,
  auth        text not null,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  commerce_id uuid,
  ua          text,
  created_at  timestamptz not null default now()
);
alter table public.push_abonnements enable row level security;

drop policy if exists "push lire les miens" on public.push_abonnements;
create policy "push lire les miens" on public.push_abonnements for select using (user_id = auth.uid());
drop policy if exists "push ajouter les miens" on public.push_abonnements;
create policy "push ajouter les miens" on public.push_abonnements for insert with check (user_id = auth.uid());
drop policy if exists "push modifier les miens" on public.push_abonnements;
create policy "push modifier les miens" on public.push_abonnements for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "push supprimer les miens" on public.push_abonnements;
create policy "push supprimer les miens" on public.push_abonnements for delete using (user_id = auth.uid());
