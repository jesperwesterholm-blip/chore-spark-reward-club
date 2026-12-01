CREATE TABLE public.planner_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, household_id uuid NOT NULL REFERENCES public.households(id),
 category text NOT NULL CHECK(category IN ('chores','reviews','reward_proposals','redemptions')), area text NOT NULL CHECK(area IN ('chores','rewards')),
 kind text NOT NULL, actor_id uuid, subject text NOT NULL, entity_id uuid NOT NULL, event_key text NOT NULL,
 available_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz,
 UNIQUE(user_id,event_key)
);
GRANT SELECT ON public.planner_notifications TO authenticated;
GRANT ALL ON public.planner_notifications TO service_role;
ALTER TABLE public.planner_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_read_own ON public.planner_notifications FOR SELECT TO authenticated USING(user_id=(select auth.uid()) AND household_id=(select public.my_household_id()));
CREATE INDEX planner_notifications_user_available_idx ON public.planner_notifications(user_id,available_at DESC);
CREATE INDEX planner_notifications_household_idx ON public.planner_notifications(household_id);
CREATE TABLE public.notification_preferences (
 user_id uuid PRIMARY KEY, chores boolean NOT NULL DEFAULT true, reviews boolean NOT NULL DEFAULT true,
 reward_proposals boolean NOT NULL DEFAULT true, redemptions boolean NOT NULL DEFAULT true,
 banners boolean NOT NULL DEFAULT true, sound boolean NOT NULL DEFAULT false, browser_alerts boolean NOT NULL DEFAULT false
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY preferences_read_own ON public.notification_preferences FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY preferences_insert_own ON public.notification_preferences FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY preferences_update_own ON public.notification_preferences FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY preferences_delete_own ON public.notification_preferences FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE FUNCTION public.mark_planner_notifications_read(_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR coalesce(array_length(_ids,1),0)>200 THEN RAISE EXCEPTION 'Invalid notification request'; END IF;
 UPDATE public.planner_notifications SET read_at=now() WHERE user_id=auth.uid() AND household_id=public.my_household_id() AND id=ANY(_ids) AND available_at<=now() AND read_at IS NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.mark_planner_notifications_read(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mark_planner_notifications_read(uuid[]) TO authenticated;
CREATE FUNCTION public.enqueue_planner_notification(_household uuid,_recipient uuid,_category text,_area text,_kind text,_actor uuid,_subject text,_entity uuid,_key text,_at timestamptz DEFAULT now()) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.planner_notifications(user_id,household_id,category,area,kind,actor_id,subject,entity_id,event_key,available_at)
 SELECT m.user_id,m.household_id,_category,_area,_kind,_actor,_subject,_entity,_key,_at FROM public.household_members m WHERE m.user_id=_recipient AND m.household_id=_household AND (_recipient IS DISTINCT FROM _actor OR _kind='reminder') ON CONFLICT(user_id,event_key) DO NOTHING;
$$;
REVOKE EXECUTE ON FUNCTION public.enqueue_planner_notification(uuid,uuid,text,text,text,uuid,text,uuid,text,timestamptz) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.notify_planner_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h uuid; recipient uuid; subject_name text; kind_name text; actor uuid; cat text; area_name text; key_name text;
BEGIN
 IF TG_TABLE_NAME='reward_proposals' THEN
  h:=NEW.household_id; subject_name:=NEW.name; area_name:='rewards'; cat:='reward_proposals';
  IF TG_OP='INSERT' THEN
   IF NEW.status<>'pending' THEN RETURN NEW; END IF;
   FOR recipient IN SELECT user_id FROM public.household_members WHERE household_id=h AND role='admin' LOOP
    PERFORM public.enqueue_planner_notification(h,recipient,cat,area_name,'reward_requested',NEW.proposed_by,subject_name,NEW.id,'proposal:'||NEW.id::text);
   END LOOP;
  ELSIF OLD.status='pending' AND NEW.status IN ('approved','rejected') THEN
   PERFORM public.enqueue_planner_notification(h,NEW.proposed_by,cat,area_name,'reward_'||NEW.status,NEW.reviewed_by,subject_name,NEW.id,'proposal-result:'||NEW.id::text);
  END IF;
 ELSIF TG_TABLE_NAME='redemptions' THEN
  h:=NEW.household_id;
  IF EXISTS(SELECT 1 FROM public.household_members WHERE household_id=h AND user_id=NEW.user_id AND role='child') THEN
   FOR recipient IN SELECT user_id FROM public.household_members WHERE household_id=h AND role IN ('admin','adult') LOOP
    PERFORM public.enqueue_planner_notification(h,recipient,'redemptions','rewards','reward_redeemed',NEW.user_id,NEW.reward_name,NEW.id,'redemption:'||NEW.id::text);
   END LOOP;
  END IF;
 ELSIF TG_TABLE_NAME='chore_assignments' THEN
  h:=NEW.household_id; SELECT name INTO subject_name FROM public.chores WHERE id=NEW.chore_id;
  IF TG_OP='INSERT' THEN
   PERFORM public.enqueue_planner_notification(h,NEW.assigned_to,'chores','chores','chore_assigned',NEW.assigned_by,subject_name,NEW.id,'assignment:'||NEW.id::text);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
   key_name:='assignment:'||NEW.id::text||':'||NEW.status||':'||coalesce(NEW.submitted_at,NEW.reviewed_at,now())::text;
   IF NEW.status='submitted' THEN
    FOR recipient IN SELECT user_id FROM public.household_members WHERE household_id=h AND role IN ('admin','adult') LOOP
     PERFORM public.enqueue_planner_notification(h,recipient,'reviews','chores','chore_submitted',NEW.assigned_to,subject_name,NEW.id,key_name);
    END LOOP;
   ELSIF NEW.status IN ('approved','returned') THEN
    PERFORM public.enqueue_planner_notification(h,NEW.assigned_to,'reviews','chores','chore_'||NEW.status,NEW.reviewed_by,subject_name,NEW.id,key_name);
   END IF;
  END IF;
 ELSIF TG_TABLE_NAME='chore_comments' THEN
  h:=NEW.household_id; SELECT name INTO subject_name FROM public.chores WHERE id=NEW.chore_id;
  FOR recipient IN SELECT m.user_id FROM public.household_members m WHERE m.household_id=h AND (m.role IN ('admin','adult') OR EXISTS(SELECT 1 FROM public.chore_assignments a WHERE a.household_id=h AND a.chore_id=NEW.chore_id AND a.assigned_to=m.user_id)) LOOP
   PERFORM public.enqueue_planner_notification(h,recipient,'chores','chores','chore_comment',NEW.user_id,subject_name,NEW.id,'comment:'||NEW.id::text);
  END LOOP;
 ELSIF TG_TABLE_NAME='chore_completions' THEN
  h:=NEW.household_id;
  IF TG_OP='INSERT' THEN
   FOR recipient IN SELECT user_id FROM public.household_members WHERE household_id=h AND role IN ('admin','adult') LOOP
    PERFORM public.enqueue_planner_notification(h,recipient,'chores','chores','chore_completed',NEW.user_id,NEW.chore_name,NEW.id,'completion:'||NEW.id::text);
   END LOOP;
   IF NEW.reminder_at IS NOT NULL THEN
    PERFORM public.enqueue_planner_notification(h,NEW.user_id,'chores','chores','reminder',NEW.user_id,coalesce(NEW.reminder_label,NEW.chore_name),NEW.id,'reminder:'||NEW.id::text,NEW.reminder_at);
   END IF;
  ELSIF NEW.undone_at IS NOT NULL OR NEW.reminder_done_at IS NOT NULL THEN
   UPDATE public.planner_notifications SET read_at=now() WHERE entity_id=NEW.id AND kind='reminder' AND read_at IS NULL;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_planner_activity() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_reward_proposals AFTER INSERT OR UPDATE ON public.reward_proposals FOR EACH ROW EXECUTE FUNCTION public.notify_planner_activity();
CREATE TRIGGER notify_reward_redemptions AFTER INSERT ON public.redemptions FOR EACH ROW EXECUTE FUNCTION public.notify_planner_activity();
CREATE TRIGGER notify_chore_assignments AFTER INSERT OR UPDATE ON public.chore_assignments FOR EACH ROW EXECUTE FUNCTION public.notify_planner_activity();
CREATE TRIGGER notify_chore_comments AFTER INSERT ON public.chore_comments FOR EACH ROW EXECUTE FUNCTION public.notify_planner_activity();
CREATE TRIGGER notify_chore_completions AFTER INSERT OR UPDATE ON public.chore_completions FOR EACH ROW EXECUTE FUNCTION public.notify_planner_activity();