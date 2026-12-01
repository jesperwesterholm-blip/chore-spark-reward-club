CREATE OR REPLACE FUNCTION public.seed_household() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); hid uuid; fresh boolean;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(uid::text));
IF EXISTS(SELECT 1 FROM public.household_members WHERE user_id=uid) THEN RETURN; END IF;
fresh:=NOT EXISTS(SELECT 1 FROM public.household_profiles WHERE user_id=uid);
INSERT INTO public.households(owner_id) VALUES(uid) ON CONFLICT(owner_id) DO UPDATE SET owner_id=EXCLUDED.owner_id RETURNING id INTO hid;
INSERT INTO public.household_members(user_id,household_id,role) VALUES(uid,hid,'admin');
INSERT INTO public.family_profiles(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
INSERT INTO public.household_profiles(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
IF fresh THEN
INSERT INTO public.rewards(user_id,name,cost,is_default) VALUES(uid,'30 min screen time',30,true),(uid,'Snack',20,true),(uid,'Cold drink',15,true),(uid,'Weekend candy',50,true);
INSERT INTO public.chores(user_id,name,points,minutes,frequency_days) VALUES(uid,'Empty the dishwasher',5,10,1),(uid,'Take out the trash',5,5,3),(uid,'Vacuum the living room',15,20,7),(uid,'Clean the bathroom',25,30,7),(uid,'Change bed sheets',15,15,14);
END IF;
END $$;