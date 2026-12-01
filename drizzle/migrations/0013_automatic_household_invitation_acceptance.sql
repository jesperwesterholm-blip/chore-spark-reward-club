CREATE FUNCTION public.accept_household_invite(_token text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE invitation public.household_invites%ROWTYPE; profile public.family_profiles%ROWTYPE; chosen_name text; chosen_relation text;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT * INTO invitation FROM public.household_invites WHERE token = _token FOR UPDATE;
IF NOT FOUND OR invitation.email <> lower(coalesce(auth.jwt()->>'email','')) THEN RAISE EXCEPTION 'Invitation is expired, used, or belongs to another email'; END IF;
IF invitation.accepted_at IS NOT NULL THEN
  IF EXISTS (SELECT 1 FROM public.household_members WHERE user_id = auth.uid() AND household_id = invitation.household_id) THEN RETURN; END IF;
  RAISE EXCEPTION 'Invitation is expired, used, or belongs to another email';
END IF;
IF invitation.expires_at <= now() THEN RAISE EXCEPTION 'Invitation is expired, used, or belongs to another email'; END IF;
SELECT * INTO profile FROM public.family_profiles WHERE user_id = auth.uid();
chosen_name := left(coalesce(nullif(trim(profile.display_name),''), nullif(trim(auth.jwt()->'user_metadata'->>'display_name'),''), nullif(split_part(auth.jwt()->>'email','@',1),''), 'Family member'),80);
chosen_relation := left(coalesce(nullif(trim(profile.family_relation),''), CASE WHEN invitation.role = 'child' THEN 'Child' ELSE 'Adult' END),80);
PERFORM public.join_household(_token, chosen_name, chosen_relation);
END $$;
REVOKE EXECUTE ON FUNCTION public.accept_household_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_household_invite(text) TO authenticated;
