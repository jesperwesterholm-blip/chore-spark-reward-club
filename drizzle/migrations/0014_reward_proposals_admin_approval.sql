CREATE TABLE public.reward_proposals (
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), household_id uuid NOT NULL REFERENCES public.households(id), proposed_by uuid NOT NULL, name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120), suggested_cost integer NOT NULL CHECK(suggested_cost>0), price_reason text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), final_cost integer CHECK(final_cost>0), reviewed_by uuid, reviewed_at timestamptz, reward_id uuid REFERENCES public.rewards(id), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.reward_proposals TO authenticated;
GRANT ALL ON public.reward_proposals TO service_role;
ALTER TABLE public.reward_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY reward_proposals_read ON public.reward_proposals FOR SELECT TO authenticated USING(household_id=(select public.my_household_id()) AND (proposed_by=(select auth.uid()) OR (select public.my_household_role())='admin'));
CREATE POLICY reward_proposals_insert ON public.reward_proposals FOR INSERT TO authenticated WITH CHECK(household_id=(select public.my_household_id()) AND proposed_by=(select auth.uid()) AND (select public.my_household_role())='child' AND status='pending' AND final_cost IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND reward_id IS NULL);
CREATE INDEX reward_proposals_household_idx ON public.reward_proposals(household_id,created_at);
CREATE OR REPLACE FUNCTION public.review_reward_proposal(_proposal_id uuid,_approve boolean,_cost integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.reward_proposals%ROWTYPE; new_reward uuid;
BEGIN
IF public.my_household_role() IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'Only administrators can approve rewards'; END IF;
SELECT * INTO p FROM public.reward_proposals WHERE id=_proposal_id AND household_id=public.my_household_id() FOR UPDATE;
IF NOT FOUND OR p.status<>'pending' THEN RAISE EXCEPTION 'Proposal is no longer pending'; END IF;
IF _approve THEN
IF _cost IS NULL OR _cost<1 THEN RAISE EXCEPTION 'Choose a positive whole-number cost'; END IF;
INSERT INTO public.rewards(user_id,name,cost) VALUES(public.my_household_owner(),p.name,_cost) RETURNING id INTO new_reward;
END IF;
UPDATE public.reward_proposals SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,final_cost=CASE WHEN _approve THEN _cost ELSE NULL END,reviewed_by=auth.uid(),reviewed_at=now(),reward_id=new_reward WHERE id=p.id;
END $$;
REVOKE ALL ON FUNCTION public.review_reward_proposal(uuid,boolean,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.review_reward_proposal(uuid,boolean,integer) TO authenticated,service_role;
ALTER POLICY family_rewards_insert ON public.rewards WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin');
ALTER POLICY family_rewards_update ON public.rewards USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin') WITH CHECK(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin');
ALTER POLICY family_rewards_delete ON public.rewards USING(user_id=(select public.my_household_owner()) AND (select public.my_household_role())='admin');