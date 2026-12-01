CREATE TABLE public.households (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL UNIQUE, name text NOT NULL DEFAULT 'My household', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.households TO authenticated; GRANT ALL ON public.households TO service_role;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.family_profiles (user_id uuid PRIMARY KEY, display_name text NOT NULL DEFAULT '', family_relation text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.family_profiles TO authenticated; GRANT ALL ON public.family_profiles TO service_role;
ALTER TABLE public.family_profiles ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.household_members (user_id uuid PRIMARY KEY, household_id uuid NOT NULL REFERENCES public.households(id), role text NOT NULL DEFAULT 'child' CHECK (role IN ('admin','adult','child')), joined_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.household_members TO authenticated; GRANT ALL ON public.household_members TO service_role;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX household_members_household_idx ON public.household_members(household_id);
CREATE TABLE public.household_invites (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), household_id uuid NOT NULL REFERENCES public.households(id), email text NOT NULL, role text NOT NULL CHECK (role IN ('adult','child')), token text NOT NULL UNIQUE DEFAULT (gen_random_uuid()::text || gen_random_uuid()::text), expires_at timestamptz NOT NULL DEFAULT (now()+interval '7 days'), accepted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.household_invites TO authenticated; GRANT ALL ON public.household_invites TO service_role;
ALTER TABLE public.household_invites ENABLE ROW LEVEL SECURITY;
CREATE INDEX household_invites_household_idx ON public.household_invites(household_id,created_at DESC);
CREATE TABLE public.chore_assignments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), household_id uuid NOT NULL REFERENCES public.households(id), chore_id uuid NOT NULL REFERENCES public.chores(id), assigned_to uuid NOT NULL, assigned_by uuid NOT NULL, points integer NOT NULL CHECK(points>0), status text NOT NULL DEFAULT 'assigned' CHECK(status IN ('assigned','submitted','approved','returned')), comment text NOT NULL DEFAULT '', photo_path text, review_comment text NOT NULL DEFAULT '', submitted_at timestamptz, reviewed_at timestamptz, reviewed_by uuid, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.chore_assignments TO authenticated; GRANT ALL ON public.chore_assignments TO service_role;
ALTER TABLE public.chore_assignments ENABLE ROW LEVEL SECURITY;
CREATE INDEX chore_assignments_household_idx ON public.chore_assignments(household_id,created_at DESC);
CREATE INDEX chore_assignments_assignee_idx ON public.chore_assignments(assigned_to,created_at DESC);
CREATE UNIQUE INDEX chore_assignments_active_idx ON public.chore_assignments(chore_id) WHERE status <> 'approved';
ALTER TABLE public.chore_completions ADD COLUMN household_id uuid REFERENCES public.households(id), ADD COLUMN completed_by_name text;
ALTER TABLE public.redemptions ADD COLUMN household_id uuid REFERENCES public.households(id), ADD COLUMN redeemed_by_name text;
CREATE INDEX chore_completions_household_idx ON public.chore_completions(household_id,completed_at DESC);
CREATE INDEX redemptions_household_idx ON public.redemptions(household_id,redeemed_at DESC);
INSERT INTO public.households(owner_id) SELECT user_id FROM public.household_profiles ON CONFLICT DO NOTHING;
INSERT INTO public.household_members(user_id,household_id,role) SELECT owner_id,id,'admin' FROM public.households ON CONFLICT DO NOTHING;
INSERT INTO public.family_profiles(user_id) SELECT user_id FROM public.household_members ON CONFLICT DO NOTHING;
UPDATE public.chore_completions c SET household_id=h.id FROM public.households h WHERE c.user_id=h.owner_id;
UPDATE public.redemptions r SET household_id=h.id FROM public.households h WHERE r.user_id=h.owner_id;
CREATE FUNCTION public.my_household_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT household_id FROM public.household_members WHERE user_id=auth.uid() $$;
CREATE FUNCTION public.my_household_owner() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT h.owner_id FROM public.households h JOIN public.household_members m ON m.household_id=h.id WHERE m.user_id=auth.uid() $$;
CREATE FUNCTION public.my_household_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT role FROM public.household_members WHERE user_id=auth.uid() $$;
CREATE FUNCTION public.my_family_user_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT user_id FROM public.household_members WHERE household_id=public.my_household_id() $$;
REVOKE EXECUTE ON FUNCTION public.my_household_id(),public.my_household_owner(),public.my_household_role(),public.my_family_user_ids() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_household_id(),public.my_household_owner(),public.my_household_role(),public.my_family_user_ids() TO authenticated,service_role;
CREATE POLICY family_household_read ON public.households FOR SELECT TO authenticated USING(id=(select public.my_household_id()));
CREATE POLICY family_members_read ON public.household_members FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()));
CREATE POLICY family_profiles_read ON public.family_profiles FOR SELECT TO authenticated USING(user_id=(select auth.uid()) OR user_id IN(select public.my_family_user_ids()));
CREATE POLICY family_profiles_insert ON public.family_profiles FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY family_profiles_update ON public.family_profiles FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY family_invites_read ON public.household_invites FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()) AND (select public.my_household_role())='admin');
CREATE POLICY family_assignments_read ON public.chore_assignments FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()) AND ((select public.my_household_role()) IN ('admin','adult') OR assigned_to=(select auth.uid())));
DROP POLICY "Own profile" ON public.household_profiles;
CREATE POLICY family_profile_read ON public.household_profiles FOR SELECT TO authenticated USING(user_id=(select public.my_household_owner()));
CREATE POLICY family_profile_insert ON public.household_profiles FOR INSERT TO authenticated WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin');
CREATE POLICY family_profile_update ON public.household_profiles FOR UPDATE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin') WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin');
DROP POLICY "Own chores" ON public.chores;
CREATE POLICY family_chores_read ON public.chores FOR SELECT TO authenticated USING(user_id=(select public.my_household_owner()));
CREATE POLICY family_chores_insert ON public.chores FOR INSERT TO authenticated WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
CREATE POLICY family_chores_update ON public.chores FOR UPDATE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult')) WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
CREATE POLICY family_chores_delete ON public.chores FOR DELETE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
DROP POLICY "Own rewards" ON public.rewards;
CREATE POLICY family_rewards_read ON public.rewards FOR SELECT TO authenticated USING(user_id=(select public.my_household_owner()));
CREATE POLICY family_rewards_insert ON public.rewards FOR INSERT TO authenticated WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
CREATE POLICY family_rewards_update ON public.rewards FOR UPDATE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult')) WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
CREATE POLICY family_rewards_delete ON public.rewards FOR DELETE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
DROP POLICY "Own availability" ON public.availability;
CREATE POLICY family_availability_read ON public.availability FOR SELECT TO authenticated USING(user_id=(select public.my_household_owner()));
CREATE POLICY family_availability_insert ON public.availability FOR INSERT TO authenticated WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
CREATE POLICY family_availability_update ON public.availability FOR UPDATE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult')) WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
CREATE POLICY family_availability_delete ON public.availability FOR DELETE TO authenticated USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role()) IN ('admin','adult'));
DROP POLICY "Read own completions" ON public.chore_completions;
CREATE POLICY family_completions_read ON public.chore_completions FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()));
DROP POLICY "Read own redemptions" ON public.redemptions;
CREATE POLICY family_redemptions_read ON public.redemptions FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()) AND (user_id=(select auth.uid()) OR (select public.my_household_role()) IN ('admin','adult')));
CREATE OR REPLACE FUNCTION public.seed_household() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); hid uuid;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(uid::text));
IF EXISTS(SELECT 1 FROM public.household_members WHERE user_id=uid) THEN RETURN; END IF;
INSERT INTO public.households(owner_id) VALUES(uid) ON CONFLICT(owner_id) DO UPDATE SET owner_id=EXCLUDED.owner_id RETURNING id INTO hid;
INSERT INTO public.household_members(user_id,household_id,role) VALUES(uid,hid,'admin');
INSERT INTO public.family_profiles(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
INSERT INTO public.household_profiles(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
END $$;
CREATE FUNCTION public.create_household_invite(_email text,_role text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result text;
BEGIN
IF public.my_household_role() IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'Only administrators can invite'; END IF;
IF _role NOT IN ('adult','child') OR length(trim(_email))>254 OR trim(_email) NOT LIKE '%_@_%._%' THEN RAISE EXCEPTION 'Choose an email and role'; END IF;
INSERT INTO public.household_invites(household_id,email,role) VALUES(public.my_household_id(),lower(trim(_email)),_role) RETURNING token INTO result; RETURN result;
END $$;
CREATE FUNCTION public.join_household(_token text,_name text,_relation text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE invitation public.household_invites%ROWTYPE; old_hid uuid;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
IF length(trim(_name)) NOT BETWEEN 1 AND 80 OR length(trim(_relation)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Enter your name and family relation'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT * INTO invitation FROM public.household_invites WHERE token=_token FOR UPDATE;
IF NOT FOUND OR invitation.accepted_at IS NOT NULL OR invitation.expires_at<=now() OR invitation.email<>lower(coalesce(auth.jwt()->>'email','')) THEN RAISE EXCEPTION 'Invitation is expired, used, or belongs to another email'; END IF;
SELECT household_id INTO old_hid FROM public.household_members WHERE user_id=auth.uid();
IF old_hid=invitation.household_id THEN RAISE EXCEPTION 'Already in this household'; END IF;
IF EXISTS(SELECT 1 FROM public.household_members WHERE household_id=old_hid AND user_id<>auth.uid()) THEN RAISE EXCEPTION 'You already belong to a shared household'; END IF;
INSERT INTO public.household_members(user_id,household_id,role) VALUES(auth.uid(),invitation.household_id,invitation.role) ON CONFLICT(user_id) DO UPDATE SET household_id=EXCLUDED.household_id,role=EXCLUDED.role;
INSERT INTO public.family_profiles(user_id,display_name,family_relation) VALUES(auth.uid(),trim(_name),trim(_relation)) ON CONFLICT(user_id) DO UPDATE SET display_name=EXCLUDED.display_name,family_relation=EXCLUDED.family_relation;
UPDATE public.household_invites SET accepted_at=now() WHERE id=invitation.id;
END $$;
CREATE FUNCTION public.set_member_role(_user_id uuid,_role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hid uuid:=public.my_household_id(); old_role text;
BEGIN
IF public.my_household_role() IS DISTINCT FROM 'admin' OR _role NOT IN ('admin','adult','child') THEN RAISE EXCEPTION 'Only administrators can change roles'; END IF;
PERFORM 1 FROM public.households WHERE id=hid FOR UPDATE;
SELECT role INTO old_role FROM public.household_members WHERE user_id=_user_id AND household_id=hid;
IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
IF old_role='child' AND _role<>'child' THEN RAISE EXCEPTION 'Child accounts cannot be promoted'; END IF;
IF old_role='admin' AND _role<>'admin' AND (SELECT count(*) FROM public.household_members WHERE household_id=hid AND role='admin')<=1 THEN RAISE EXCEPTION 'Keep at least one administrator'; END IF;
UPDATE public.household_members SET role=_role WHERE user_id=_user_id;
END $$;
CREATE FUNCTION public.assign_chore(_chore_id uuid,_user_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chores%ROWTYPE; result uuid;
BEGIN
IF public.my_household_role() NOT IN ('admin','adult') OR public.my_household_role() IS NULL THEN RAISE EXCEPTION 'Only adults can assign chores'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.household_members WHERE user_id=_user_id AND household_id=public.my_household_id() AND role='child') THEN RAISE EXCEPTION 'Choose a child in your household'; END IF;
SELECT * INTO c FROM public.chores WHERE id=_chore_id AND user_id=public.my_household_owner() FOR UPDATE;
IF NOT FOUND OR c.archived THEN RAISE EXCEPTION 'Chore not found'; END IF;
IF c.last_completed_at IS NOT NULL AND (c.one_off OR now()<c.last_completed_at+make_interval(days=>greatest(coalesce(c.frequency_days,1),1))) THEN RAISE EXCEPTION 'This chore is already completed'; END IF;
INSERT INTO public.chore_assignments(household_id,chore_id,assigned_to,assigned_by,points) VALUES(public.my_household_id(),c.id,_user_id,auth.uid(),c.points) RETURNING id INTO result;
RETURN result;
END $$;
CREATE FUNCTION public.submit_chore(_assignment_id uuid,_comment text,_photo_path text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.chore_assignments%ROWTYPE;
BEGIN
SELECT * INTO a FROM public.chore_assignments WHERE id=_assignment_id AND assigned_to=auth.uid() AND household_id=public.my_household_id() FOR UPDATE;
IF NOT FOUND OR a.status NOT IN ('assigned','returned') OR public.my_household_role() IS DISTINCT FROM 'child' THEN RAISE EXCEPTION 'This assignment cannot be submitted'; END IF;
IF length(coalesce(_comment,''))>2000 THEN RAISE EXCEPTION 'Comment is too long'; END IF;
IF _photo_path IS NOT NULL AND (_photo_path NOT LIKE auth.uid()::text||'/'||a.id::text||'/%' OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='chore-evidence' AND name=_photo_path)) THEN RAISE EXCEPTION 'Photo not found'; END IF;
UPDATE public.chore_assignments SET status='submitted',comment=coalesce(_comment,''),photo_path=_photo_path,submitted_at=now(),review_comment='' WHERE id=a.id;
END $$;
CREATE OR REPLACE FUNCTION public.attach_chore_reminder() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE c public.chores%ROWTYPE;
BEGIN
SELECT * INTO c FROM public.chores WHERE id=NEW.chore_id;
IF c.cycle_minutes IS NOT NULL AND nullif(trim(c.follow_up),'') IS NOT NULL THEN NEW.reminder_at:=NEW.completed_at+make_interval(mins=>c.cycle_minutes); NEW.reminder_label:=c.follow_up; END IF;
RETURN NEW;
END $$;
CREATE FUNCTION public.review_chore(_assignment_id uuid,_approve boolean,_comment text DEFAULT '') RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.chore_assignments%ROWTYPE; c public.chores%ROWTYPE; performer text;
BEGIN
IF public.my_household_role() NOT IN ('admin','adult') OR public.my_household_role() IS NULL THEN RAISE EXCEPTION 'Only adults can approve'; END IF;
SELECT * INTO a FROM public.chore_assignments WHERE id=_assignment_id AND household_id=public.my_household_id() FOR UPDATE;
IF NOT FOUND OR a.status<>'submitted' THEN RAISE EXCEPTION 'This submission has already changed'; END IF;
IF length(coalesce(_comment,''))>2000 THEN RAISE EXCEPTION 'Comment is too long'; END IF;
SELECT * INTO c FROM public.chores WHERE id=a.chore_id AND user_id=public.my_household_owner() FOR UPDATE;
IF NOT FOUND OR c.archived THEN RAISE EXCEPTION 'Chore not found'; END IF;
IF _approve THEN
PERFORM pg_advisory_xact_lock(hashtext(a.assigned_to::text));
IF c.last_completed_at IS NOT NULL AND (c.one_off OR now()<c.last_completed_at+make_interval(days=>greatest(coalesce(c.frequency_days,1),1))) THEN RAISE EXCEPTION 'This chore is already completed'; END IF;
SELECT nullif(trim(display_name),'') INTO performer FROM public.family_profiles WHERE user_id=a.assigned_to;
INSERT INTO public.chore_completions(user_id,chore_id,chore_name,points,household_id,completed_by_name) VALUES(a.assigned_to,c.id,c.name,a.points,a.household_id,coalesce(performer,'Family member'));
UPDATE public.chores SET last_completed_at=now() WHERE id=c.id;
END IF;
UPDATE public.chore_assignments SET status=CASE WHEN _approve THEN 'approved' ELSE 'returned' END,review_comment=coalesce(_comment,''),reviewed_at=now(),reviewed_by=auth.uid() WHERE id=a.id;
RETURN CASE WHEN _approve THEN a.points ELSE 0 END;
END $$;
CREATE OR REPLACE FUNCTION public.complete_chore(_chore_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chores%ROWTYPE; performer text;
BEGIN
IF public.my_household_role() NOT IN ('admin','adult') OR public.my_household_role() IS NULL THEN RAISE EXCEPTION 'Children must submit assigned chores for approval'; END IF;
SELECT * INTO c FROM public.chores WHERE id=_chore_id AND user_id=public.my_household_owner() FOR UPDATE;
IF NOT FOUND OR c.archived THEN RAISE EXCEPTION 'Chore not found'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
IF EXISTS(SELECT 1 FROM public.chore_assignments WHERE chore_id=c.id AND status<>'approved') THEN RAISE EXCEPTION 'This chore is assigned to a child'; END IF;
IF c.last_completed_at IS NOT NULL AND (c.one_off OR now()<c.last_completed_at+make_interval(days=>greatest(coalesce(c.frequency_days,1),1))) THEN RAISE EXCEPTION 'This chore is already completed'; END IF;
SELECT nullif(trim(display_name),'') INTO performer FROM public.family_profiles WHERE user_id=auth.uid();
INSERT INTO public.chore_completions(user_id,chore_id,chore_name,points,household_id,completed_by_name) VALUES(auth.uid(),c.id,c.name,c.points,public.my_household_id(),coalesce(performer,'Family member'));
UPDATE public.chores SET last_completed_at=now() WHERE id=c.id;
RETURN c.points;
END $$;
CREATE OR REPLACE FUNCTION public.undo_chore(_chore_id uuid,_completed_at timestamptz) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chores%ROWTYPE; completion public.chore_completions%ROWTYPE; bal integer;
BEGIN
IF public.my_household_role() NOT IN ('admin','adult') OR public.my_household_role() IS NULL THEN RAISE EXCEPTION 'Only adults can undo their completions'; END IF;
SELECT * INTO c FROM public.chores WHERE id=_chore_id AND user_id=public.my_household_owner() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Chore not found'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT * INTO completion FROM public.chore_completions WHERE chore_id=c.id AND undone_at IS NULL ORDER BY completed_at DESC LIMIT 1 FOR UPDATE;
IF NOT FOUND OR completion.completed_at<>_completed_at OR completion.user_id<>auth.uid() THEN RAISE EXCEPTION 'Only the person who completed this chore can undo it'; END IF;
SELECT public.point_balance() INTO bal;
IF bal<completion.points THEN RAISE EXCEPTION 'These points have already been spent; this chore cannot be undone'; END IF;
UPDATE public.chore_completions SET undone_at=now() WHERE id=completion.id;
UPDATE public.chores SET last_completed_at=(SELECT max(completed_at) FROM public.chore_completions WHERE chore_id=c.id AND undone_at IS NULL) WHERE id=c.id;
RETURN bal-completion.points;
END $$;
CREATE OR REPLACE FUNCTION public.redeem_reward(_reward_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.rewards%ROWTYPE; bal integer; performer text;
BEGIN
IF auth.uid() IS NULL OR public.my_household_id() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
SELECT * INTO r FROM public.rewards WHERE id=_reward_id AND user_id=public.my_household_owner();
IF NOT FOUND THEN RAISE EXCEPTION 'Reward not found'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT public.point_balance() INTO bal;
IF bal<r.cost THEN RAISE EXCEPTION 'Not enough points'; END IF;
SELECT nullif(trim(display_name),'') INTO performer FROM public.family_profiles WHERE user_id=auth.uid();
INSERT INTO public.redemptions(user_id,reward_id,reward_name,cost,household_id,redeemed_by_name) VALUES(auth.uid(),r.id,r.name,r.cost,public.my_household_id(),coalesce(performer,'Family member'));
RETURN bal-r.cost;
END $$;
CREATE OR REPLACE FUNCTION public.point_balance() RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT coalesce((SELECT sum(points) FROM public.chore_completions WHERE user_id=auth.uid() AND household_id=public.my_household_id() AND undone_at IS NULL),0)::int-coalesce((SELECT sum(cost) FROM public.redemptions WHERE user_id=auth.uid() AND household_id=public.my_household_id()),0)::int $$;
REVOKE EXECUTE ON FUNCTION public.create_household_invite(text,text),public.join_household(text,text,text),public.set_member_role(uuid,text),public.assign_chore(uuid,uuid),public.submit_chore(uuid,text,text),public.review_chore(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_household_invite(text,text),public.join_household(text,text,text),public.set_member_role(uuid,text),public.assign_chore(uuid,uuid),public.submit_chore(uuid,text,text),public.review_chore(uuid,boolean,text) TO authenticated;
CREATE POLICY chore_evidence_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='chore-evidence' AND (storage.foldername(name))[1]=(select auth.uid())::text AND EXISTS(SELECT 1 FROM public.chore_assignments a WHERE a.id::text=(storage.foldername(name))[2] AND a.assigned_to=(select auth.uid()) AND a.status IN ('assigned','returned') AND a.household_id=(select public.my_household_id())) AND (select public.my_household_role())='child');
CREATE POLICY chore_evidence_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='chore-evidence' AND ((storage.foldername(name))[1]=(select auth.uid())::text OR EXISTS(SELECT 1 FROM public.chore_assignments a WHERE a.id::text=(storage.foldername(name))[2] AND a.household_id=(select public.my_household_id()) AND (select public.my_household_role()) IN ('admin','adult'))));