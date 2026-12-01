ALTER TABLE public.rewards ADD COLUMN beneficiary_id uuid;
UPDATE public.rewards r SET beneficiary_id=p.proposed_by FROM public.reward_proposals p WHERE p.reward_id=r.id AND p.status='approved';
CREATE INDEX rewards_beneficiary_idx ON public.rewards(beneficiary_id);
CREATE OR REPLACE FUNCTION public.review_reward_proposal(_proposal_id uuid,_approve boolean,_cost integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.reward_proposals%ROWTYPE; new_reward uuid;
BEGIN
IF public.my_household_role() IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'Only administrators can approve rewards'; END IF;
SELECT * INTO p FROM public.reward_proposals WHERE id=_proposal_id AND household_id=public.my_household_id() FOR UPDATE;
IF NOT FOUND OR p.status<>'pending' THEN RAISE EXCEPTION 'Proposal is no longer pending'; END IF;
IF _approve THEN
IF _cost IS NULL OR _cost<1 THEN RAISE EXCEPTION 'Choose a positive whole-number cost'; END IF;
INSERT INTO public.rewards(user_id,name,cost,beneficiary_id) VALUES(public.my_household_owner(),p.name,_cost,p.proposed_by) RETURNING id INTO new_reward;
END IF;
UPDATE public.reward_proposals SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,final_cost=CASE WHEN _approve THEN _cost ELSE NULL END,reviewed_by=auth.uid(),reviewed_at=now(),reward_id=new_reward WHERE id=p.id;
END $$;
CREATE OR REPLACE FUNCTION public.redeem_reward(_reward_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.rewards%ROWTYPE; bal integer; performer text;
BEGIN
IF auth.uid() IS NULL OR public.my_household_id() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
SELECT * INTO r FROM public.rewards WHERE id=_reward_id AND user_id=public.my_household_owner() AND archived=false AND (beneficiary_id IS NULL OR beneficiary_id=auth.uid());
IF NOT FOUND THEN RAISE EXCEPTION 'Reward not available for your profile'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT public.point_balance() INTO bal;
IF bal<r.cost THEN RAISE EXCEPTION 'Not enough points'; END IF;
SELECT nullif(trim(display_name),'') INTO performer FROM public.family_profiles WHERE user_id=auth.uid();
INSERT INTO public.redemptions(user_id,reward_id,reward_name,cost,household_id,redeemed_by_name) VALUES(auth.uid(),r.id,r.name,r.cost,public.my_household_id(),coalesce(performer,'Family member'));
RETURN bal-r.cost;
END $$;
ALTER POLICY family_rewards_read ON public.rewards USING(user_id=(select public.my_household_owner()) AND (beneficiary_id IS NULL OR beneficiary_id=(select auth.uid()) OR (select public.my_household_role())='admin'));