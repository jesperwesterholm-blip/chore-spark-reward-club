ALTER TABLE public.household_profiles ADD COLUMN adult_count integer, ADD COLUMN child_count integer;
ALTER TABLE public.household_profiles ADD CONSTRAINT household_adult_count_nonnegative CHECK (adult_count >= 0), ADD CONSTRAINT household_child_count_nonnegative CHECK (child_count >= 0);
COMMENT ON COLUMN public.household_profiles.adult_count IS 'Explicit adult count; null falls back to legacy household size and listed child ages.';
COMMENT ON COLUMN public.household_profiles.child_count IS 'Explicit child count independent of optional child ages; null falls back to legacy household data.';