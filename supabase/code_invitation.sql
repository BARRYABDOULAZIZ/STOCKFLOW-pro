-- Vérifie un code d'invitation AVANT de créer le compte (écran « Rejoindre une boutique »).
-- Sans ce contrôle, un code faux créait quand même un compte sans boutique (cas de « moctar », 17/12/2026).
-- Ne renvoie que vrai/faux : aucune information sur la boutique. Les codes font 16 caractères
-- hexadécimaux, donc impossibles à deviner en essayant au hasard.
create or replace function public.code_invitation_valide(p_code text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (select 1 from public.commerces where invite_code = lower(trim(p_code)))
$$;

revoke all on function public.code_invitation_valide(text) from public;
grant execute on function public.code_invitation_valide(text) to anon, authenticated;
