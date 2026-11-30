CREATE TABLE public.household_profiles (
  user_id uuid PRIMARY KEY,
  home_type text NOT NULL DEFAULT 'apartment',
  rooms jsonb NOT NULL DEFAULT '[]'::jsonb,
  people_count integer NOT NULL DEFAULT 1,
  kids jsonb NOT NULL DEFAULT '[]'::jsonb,
  pets jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  weekday smallint NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  status text NOT NULL DEFAULT 'work',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX availability_user_idx ON public.availability (user_id, weekday);
CREATE TABLE public.chores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  points integer NOT NULL DEFAULT 10,
  minutes integer NOT NULL DEFAULT 10,
  frequency_days integer,
  one_off boolean NOT NULL DEFAULT false,
  due_date date,
  last_completed_at timestamptz,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chores_user_idx ON public.chores (user_id, created_at);
CREATE TABLE public.chore_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  chore_id uuid REFERENCES public.chores(id) ON DELETE SET NULL,
  chore_name text NOT NULL,
  points integer NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chore_completions_user_idx ON public.chore_completions (user_id, completed_at DESC);
CREATE INDEX chore_completions_chore_idx ON public.chore_completions (chore_id);
CREATE TABLE public.rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  cost integer NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rewards_user_idx ON public.rewards (user_id, created_at);
CREATE TABLE public.redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reward_id uuid REFERENCES public.rewards(id) ON DELETE SET NULL,
  reward_name text NOT NULL,
  cost integer NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX redemptions_user_idx ON public.redemptions (user_id, redeemed_at DESC);
CREATE INDEX redemptions_reward_idx ON public.redemptions (reward_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.household_profiles, public.availability, public.chores, public.chore_completions, public.rewards, public.redemptions TO authenticated;
GRANT ALL ON public.household_profiles, public.availability, public.chores, public.chore_completions, public.rewards, public.redemptions TO service_role;

ALTER TABLE public.household_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chore_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redemptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own profile" ON public.household_profiles FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own availability" ON public.availability FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own chores" ON public.chores FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own rewards" ON public.rewards FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
-- completions and redemptions are only written via functions; owners can read and delete
CREATE POLICY "Read own completions" ON public.chore_completions FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Read own redemptions" ON public.redemptions FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.point_balance()
RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT COALESCE((SELECT sum(points) FROM public.chore_completions WHERE user_id = auth.uid()),0)::int
       - COALESCE((SELECT sum(cost) FROM public.redemptions WHERE user_id = auth.uid()),0)::int;
$$;

CREATE OR REPLACE FUNCTION public.complete_chore(_chore_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.chores%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.chores WHERE id = _chore_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chore not found'; END IF;
  INSERT INTO public.chore_completions (user_id, chore_id, chore_name, points) VALUES (auth.uid(), c.id, c.name, c.points);
  UPDATE public.chores SET last_completed_at = now(), archived = (c.one_off OR archived) WHERE id = c.id;
  RETURN c.points;
END $$;

CREATE OR REPLACE FUNCTION public.redeem_reward(_reward_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rewards%ROWTYPE; bal integer;
BEGIN
  SELECT * INTO r FROM public.rewards WHERE id = _reward_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Reward not found'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
  SELECT COALESCE((SELECT sum(points) FROM public.chore_completions WHERE user_id = auth.uid()),0)
       - COALESCE((SELECT sum(cost) FROM public.redemptions WHERE user_id = auth.uid()),0) INTO bal;
  IF bal < r.cost THEN RAISE EXCEPTION 'Not enough points'; END IF;
  INSERT INTO public.redemptions (user_id, reward_id, reward_name, cost) VALUES (auth.uid(), r.id, r.name, r.cost);
  RETURN bal - r.cost;
END $$;

CREATE OR REPLACE FUNCTION public.seed_household()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM public.household_profiles WHERE user_id = uid) THEN RETURN; END IF;
  INSERT INTO public.household_profiles (user_id) VALUES (uid);
  INSERT INTO public.rewards (user_id, name, cost, is_default) VALUES
    (uid, '30 min screen time', 30, true), (uid, 'Snack', 20, true),
    (uid, 'Cold drink', 15, true), (uid, 'Weekend candy', 50, true);
  INSERT INTO public.chores (user_id, name, points, minutes, frequency_days) VALUES
    (uid, 'Empty the dishwasher', 5, 10, 1), (uid, 'Take out the trash', 5, 5, 3),
    (uid, 'Vacuum the living room', 15, 20, 7), (uid, 'Clean the bathroom', 25, 30, 7),
    (uid, 'Change bed sheets', 15, 15, 14);
END $$;

REVOKE EXECUTE ON FUNCTION public.complete_chore(uuid), public.redeem_reward(uuid), public.seed_household(), public.point_balance() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.complete_chore(uuid), public.redeem_reward(uuid), public.seed_household(), public.point_balance() TO authenticated;