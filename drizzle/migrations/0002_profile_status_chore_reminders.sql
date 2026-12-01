ALTER TABLE public.household_profiles ADD COLUMN current_status text, ADD COLUMN return_home_at timestamptz;
ALTER TABLE public.household_profiles ADD CONSTRAINT household_current_status_valid CHECK (current_status IS NULL OR current_status IN ('home','work','away'));
ALTER TABLE public.chores ADD COLUMN cycle_minutes integer, ADD COLUMN follow_up text;
ALTER TABLE public.chores ADD CONSTRAINT chore_cycle_minutes_valid CHECK (cycle_minutes IS NULL OR cycle_minutes BETWEEN 1 AND 10080);
ALTER TABLE public.chore_completions ADD COLUMN reminder_at timestamptz, ADD COLUMN reminder_label text, ADD COLUMN reminder_done_at timestamptz;
CREATE INDEX chore_reminders_user_time_idx ON public.chore_completions(user_id, reminder_at) WHERE reminder_at IS NOT NULL AND undone_at IS NULL AND reminder_done_at IS NULL;
CREATE OR REPLACE FUNCTION public.attach_chore_reminder() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c public.chores%ROWTYPE;
BEGIN
SELECT * INTO c FROM public.chores WHERE id = NEW.chore_id AND user_id = NEW.user_id;
IF c.cycle_minutes IS NOT NULL AND nullif(trim(c.follow_up),'') IS NOT NULL THEN
NEW.reminder_at := NEW.completed_at + make_interval(mins => c.cycle_minutes);
NEW.reminder_label := c.follow_up;
END IF;
RETURN NEW;
END $$;
CREATE TRIGGER attach_chore_reminder BEFORE INSERT ON public.chore_completions FOR EACH ROW EXECUTE FUNCTION public.attach_chore_reminder();
CREATE OR REPLACE FUNCTION public.finish_chore_reminder(_completion_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
UPDATE public.chore_completions SET reminder_done_at = now() WHERE id = _completion_id AND user_id = auth.uid() AND undone_at IS NULL AND reminder_at IS NOT NULL AND reminder_at <= now() AND reminder_done_at IS NULL;
IF NOT FOUND THEN RAISE EXCEPTION 'Reminder is not ready or has already changed'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.finish_chore_reminder(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_chore_reminder(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.attach_chore_reminder() FROM PUBLIC, anon;