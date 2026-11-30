-- Un numéro de téléphone = un seul compte « Créer un commerce »
-- La page d'inscription appelle cette fonction AVANT de créer le compte.
-- Elle répond seulement true / false : aucun nom, e-mail ou numéro n'est renvoyé.
-- Comparaison sur les 9 derniers chiffres : « 77 123 45 67 », « +221771234567 » et « 00221 77 123 45 67 » = même numéro.

create or replace function public.bb_tel_chiffres(t text)
returns text language sql immutable as $$
  select right(regexp_replace(coalesce(t, ''), '\D', '', 'g'), 9)
$$;

create or replace function public.tel_deja_utilise(p_tel text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select length(public.bb_tel_chiffres(p_tel)) >= 8 and (
    exists (
      select 1 from auth.users u
      where coalesce(u.raw_user_meta_data->>'sf_action', '') = 'create'
        and public.bb_tel_chiffres(u.raw_user_meta_data->>'sf_tel') = public.bb_tel_chiffres(p_tel)
    )
    or exists (
      select 1 from public.commerces c
      where public.bb_tel_chiffres(c.telephone) = public.bb_tel_chiffres(p_tel)
    )
  )
$$;

revoke all on function public.tel_deja_utilise(text) from public;
grant execute on function public.tel_deja_utilise(text) to anon, authenticated;
