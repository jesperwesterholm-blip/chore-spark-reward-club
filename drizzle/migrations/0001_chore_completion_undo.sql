ALTER TABLE public.chore_completions ADD COLUMN undone_at timestamptz;
CREATE INDEX chore_completions_user_chore_completed_idx ON public.chore_completions (user_id, chore_id, completed_at DESC) WHERE undone_at IS NULL;
CREATE OR REPLACE FUNCTION public.point_balance() RETURNS integer LANGUAGE sql STABLE SET search_path = public AS $$
SELECT COALESCE((SELECT sum(points) FROM public.chore_completions WHERE user_id = auth.uid() AND undone_at IS NULL),0)::int - COALESCE((SELECT sum(cost) FROM public.redemptions WHERE user_id = auth.uid()),0)::int;
$$;
CREATE OR REPLACE FUNCTION public.complete_chore(_chore_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.chores%ROWTYPE; latest timestamptz; stamp timestamptz := now();
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT * INTO c FROM public.chores WHERE id = _chore_id AND user_id = auth.uid() FOR UPDATE;
IF NOT FOUND OR c.archived THEN RAISE EXCEPTION 'Chore not found'; END IF;
SELECT max(completed_at) INTO latest FROM public.chore_completions WHERE chore_id = c.id AND user_id = auth.uid() AND undone_at IS NULL;
IF latest IS NOT NULL AND (c.one_off OR stamp < latest + make_interval(days => greatest(coalesce(c.frequency_days,1),1))) THEN RAISE EXCEPTION 'This chore is already completed'; END IF;
INSERT INTO public.chore_completions (user_id,chore_id,chore_name,points,completed_at) VALUES (auth.uid(),c.id,c.name,c.points,stamp);
UPDATE public.chores SET last_completed_at = stamp WHERE id = c.id;
RETURN c.points;
END $$;
CREATE OR REPLACE FUNCTION public.undo_chore(_chore_id uuid, _completed_at timestamptz) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.chores%ROWTYPE; completion public.chore_completions%ROWTYPE; previous timestamptz; bal integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT * INTO c FROM public.chores WHERE id = _chore_id AND user_id = auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Chore not found'; END IF;
SELECT * INTO completion FROM public.chore_completions WHERE chore_id = c.id AND user_id = auth.uid() AND undone_at IS NULL ORDER BY completed_at DESC LIMIT 1 FOR UPDATE;
IF NOT FOUND OR completion.completed_at <> _completed_at THEN RAISE EXCEPTION 'This completion has already changed'; END IF;
SELECT public.point_balance() INTO bal;
IF bal < completion.points THEN RAISE EXCEPTION 'These points have already been spent; this chore cannot be undone'; END IF;
UPDATE public.chore_completions SET undone_at = now() WHERE id = completion.id;
SELECT max(completed_at) INTO previous FROM public.chore_completions WHERE chore_id = c.id AND user_id = auth.uid() AND undone_at IS NULL;
UPDATE public.chores SET last_completed_at = previous WHERE id = c.id;
RETURN bal - completion.points;
END $$;
REVOKE EXECUTE ON FUNCTION public.complete_chore(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_chore(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.undo_chore(uuid,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.undo_chore(uuid,timestamptz) TO authenticated;
CREATE OR REPLACE FUNCTION public.redeem_reward(_reward_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rewards%ROWTYPE; bal integer;
BEGIN
SELECT * INTO r FROM public.rewards WHERE id = _reward_id AND user_id = auth.uid();
IF NOT FOUND THEN RAISE EXCEPTION 'Reward not found'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
SELECT public.point_balance() INTO bal;
IF bal < r.cost THEN RAISE EXCEPTION 'Not enough points'; END IF;
INSERT INTO public.redemptions (user_id,reward_id,reward_name,cost) VALUES (auth.uid(),r.id,r.name,r.cost);
RETURN bal - r.cost;
END $$;