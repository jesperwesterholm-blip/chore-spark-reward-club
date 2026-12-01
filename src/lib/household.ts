type HouseholdSize = { adult_count?: number | null; child_count?: number | null; people_count?: number; kids?: unknown };

export function householdCounts(profile: HouseholdSize) {
  const total = Math.max(1, profile.people_count ?? 1);
  const listedChildren = Array.isArray(profile.kids) ? profile.kids.length : 0;
  const children = profile.child_count ?? Math.min(listedChildren, total);
  const adults = profile.adult_count ?? Math.max(0, total - children);
  return { adult_count: adults, child_count: children, people_count: adults + children };
}

export function validHouseholdCounts(adults: number, children: number) {
  return Number.isSafeInteger(adults) && Number.isSafeInteger(children) && adults >= 0 && children >= 0 && adults + children > 0;
}