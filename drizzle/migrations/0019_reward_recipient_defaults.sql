UPDATE public.rewards SET beneficiary_id=user_id WHERE beneficiary_id IS NULL;
CREATE OR REPLACE FUNCTION public.validate_reward_recipient() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF NEW.beneficiary_id IS NULL THEN NEW.beneficiary_id:=coalesce(auth.uid(),NEW.user_id); END IF;
IF NOT EXISTS(SELECT 1 FROM public.household_members m JOIN public.households h ON h.id=m.household_id WHERE m.user_id=NEW.beneficiary_id AND h.owner_id=NEW.user_id) THEN RAISE EXCEPTION 'Choose a profile in this household'; END IF;
RETURN NEW;
END $$;
CREATE TRIGGER rewards_validate_recipient BEFORE INSERT OR UPDATE OF beneficiary_id,user_id ON public.rewards FOR EACH ROW EXECUTE FUNCTION public.validate_reward_recipient();