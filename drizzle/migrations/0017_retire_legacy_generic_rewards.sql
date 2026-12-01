ALTER TABLE public.rewards ADD COLUMN archived boolean NOT NULL DEFAULT false;
UPDATE public.rewards SET archived=true WHERE is_default=true AND name IN ('30 min screen time','Snack','Cold drink','Weekend candy');
CREATE OR REPLACE FUNCTION public.redeem_reward(_reward_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.rewards%ROWTYPE; bal integer; performer text;
BEGIN
IF auth.uid() IS NULL OR public.my_household_id() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
SELECT * INTO r FROM public.rewards WHERE id=_reward_id AND user_id=public.my_household_owner() AND archived=false;
IF NOT FOUND THEN RAISE EXCEPTION 'Reward not found'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT public.point_balance() INTO bal;
IF bal<r.cost THEN RAISE EXCEPTION 'Not enough points'; END IF;
SELECT nullif(trim(display_name),'') INTO performer FROM public.family_profiles WHERE user_id=auth.uid();
INSERT INTO public.redemptions(user_id,reward_id,reward_name,cost,household_id,redeemed_by_name) VALUES(auth.uid(),r.id,r.name,r.cost,public.my_household_id(),coalesce(performer,'Family member'));
RETURN bal-r.cost;
END $$;