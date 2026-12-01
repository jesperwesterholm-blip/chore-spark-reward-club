ALTER TABLE public.chores ADD COLUMN claimed_by uuid, ADD COLUMN claimed_at timestamptz;
CREATE INDEX chores_claimed_by_idx ON public.chores(claimed_by);
CREATE TABLE public.chore_comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),chore_id uuid NOT NULL REFERENCES public.chores(id),household_id uuid NOT NULL REFERENCES public.households(id),user_id uuid NOT NULL,author_name text NOT NULL,body text NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 2000),created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.chore_comments TO authenticated; GRANT ALL ON public.chore_comments TO service_role;
ALTER TABLE public.chore_comments ENABLE ROW LEVEL SECURITY;
CREATE INDEX chore_comments_household_time_idx ON public.chore_comments(household_id,created_at DESC);
CREATE INDEX chore_comments_chore_time_idx ON public.chore_comments(chore_id,created_at DESC);
CREATE INDEX chore_comments_user_idx ON public.chore_comments(user_id);
CREATE POLICY family_comments_read ON public.chore_comments FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()));
CREATE FUNCTION public.comment_on_chore(_chore_id uuid,_body text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chores%ROWTYPE; author text;
BEGIN
SELECT * INTO c FROM public.chores WHERE id=_chore_id AND user_id=public.my_household_owner();
IF NOT FOUND OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Chore not found'; END IF;
IF public.my_household_role()='child' AND NOT EXISTS(SELECT 1 FROM public.chore_assignments WHERE chore_id=c.id AND assigned_to=auth.uid() AND household_id=public.my_household_id()) THEN RAISE EXCEPTION 'Children can only comment on their assigned chores'; END IF;
IF length(trim(_body)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Enter a comment of up to 2000 characters'; END IF;
SELECT nullif(trim(display_name),'') INTO author FROM public.family_profiles WHERE user_id=auth.uid();
INSERT INTO public.chore_comments(chore_id,household_id,user_id,author_name,body) VALUES(c.id,public.my_household_id(),auth.uid(),coalesce(author,'Family member'),trim(_body));
END $$;
CREATE FUNCTION public.claim_chore(_chore_id uuid,_claim boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chores%ROWTYPE;
BEGIN
IF public.my_household_role() NOT IN ('admin','adult') OR public.my_household_role() IS NULL THEN RAISE EXCEPTION 'Only adults can reserve chores'; END IF;
SELECT * INTO c FROM public.chores WHERE id=_chore_id AND user_id=public.my_household_owner() FOR UPDATE;
IF NOT FOUND OR c.archived THEN RAISE EXCEPTION 'Chore not found'; END IF;
IF _claim THEN
IF c.claimed_by IS NOT NULL AND c.claimed_by<>auth.uid() THEN RAISE EXCEPTION 'Another family member has reserved this chore'; END IF;
IF EXISTS(SELECT 1 FROM public.chore_assignments WHERE chore_id=c.id AND status<>'approved') THEN RAISE EXCEPTION 'This chore is assigned to a child'; END IF;
IF c.last_completed_at IS NOT NULL AND (c.one_off OR now()<c.last_completed_at+make_interval(days=>greatest(coalesce(c.frequency_days,1),1))) THEN RAISE EXCEPTION 'This chore is already completed'; END IF;
UPDATE public.chores SET claimed_by=auth.uid(),claimed_at=now() WHERE id=c.id;
ELSE
IF c.claimed_by IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only the person who reserved it can release it'; END IF;
UPDATE public.chores SET claimed_by=NULL,claimed_at=NULL WHERE id=c.id;
END IF;
END $$;
CREATE FUNCTION public.check_chore_reservation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE claimant uuid;
BEGIN
SELECT claimed_by INTO claimant FROM public.chores WHERE id=NEW.chore_id FOR UPDATE;
IF claimant IS NOT NULL AND claimant<>NEW.user_id THEN RAISE EXCEPTION 'Another family member has reserved this chore'; END IF;
UPDATE public.chores SET claimed_by=NULL,claimed_at=NULL WHERE id=NEW.chore_id;
RETURN NEW;
END $$;
CREATE TRIGGER check_chore_reservation BEFORE INSERT ON public.chore_completions FOR EACH ROW EXECUTE FUNCTION public.check_chore_reservation();
REVOKE UPDATE ON public.chores FROM authenticated;
GRANT UPDATE(name,points,minutes,frequency_days,one_off,due_date,archived,cycle_minutes,follow_up) ON public.chores TO authenticated;
REVOKE EXECUTE ON FUNCTION public.comment_on_chore(uuid,text),public.claim_chore(uuid,boolean),public.check_chore_reservation() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.comment_on_chore(uuid,text),public.claim_chore(uuid,boolean) TO authenticated;