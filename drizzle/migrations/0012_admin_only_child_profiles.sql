ALTER POLICY family_profiles_insert ON public.family_profiles WITH CHECK (
  (user_id = (select auth.uid()) AND (select public.my_household_role()) IN ('admin','adult'))
  OR ((select public.my_household_role()) = 'admin' AND user_id IN (
    SELECT m.user_id FROM public.household_members m WHERE m.household_id = (select public.my_household_id()) AND m.role = 'child'
  ))
);
ALTER POLICY family_profiles_update ON public.family_profiles USING (
  (user_id = (select auth.uid()) AND (select public.my_household_role()) IN ('admin','adult'))
  OR ((select public.my_household_role()) = 'admin' AND user_id IN (
    SELECT m.user_id FROM public.household_members m WHERE m.household_id = (select public.my_household_id()) AND m.role = 'child'
  ))
) WITH CHECK (
  (user_id = (select auth.uid()) AND (select public.my_household_role()) IN ('admin','adult'))
  OR ((select public.my_household_role()) = 'admin' AND user_id IN (
    SELECT m.user_id FROM public.household_members m WHERE m.household_id = (select public.my_household_id()) AND m.role = 'child'
  ))
);