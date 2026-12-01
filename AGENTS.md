<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Household size uses explicit adult_count and child_count with people_count saved as their sum; householdCounts derives legacy counts and feeds AI context independently of optional ages. Why: child count must not depend on supplying ages, and existing households must remain usable.
- Auth gate is client-side in src/routes/index.tsx; browser reads use RLS scoped through household_members, with legacy entity user_id retaining the household owner. Why: shared households preserve existing data and SSR has no session.
- Points and redemptions change only through owner-checked completion, approval, undo and redemption RPCs, serialized per beneficiary; balances are personal and household-scoped. Why: child submissions must not award points before adult approval or permit duplicate rewards.
- Use isCompleted for chore list partitioning; DB completion eligibility mirrors the repeat interval, with one-off chores permanently completed and as-needed chores available after one day. Why: UI and reward eligibility must agree.
- AI calls go through askAssistant (src/lib/assistant.functions.ts, requireSupabaseAuth) with strict JSON schemas per mode; client sends household context. Why: credits stay behind sign-in.
- src/start.ts uses our own attachSupabaseAuth (src/lib/auth-attacher.ts). Why: the generated attacher was absent.
- Schedule rule: time not covered by an availability block counts as "home". Why: simplest default for users.
- Saved profile presence overrides weekly availability until cleared; an elapsed return time means home. Why: manual whereabouts must drive both current and return-home suggestions.
- Chore cycles snapshot reminders on completion; owner/adult-checked cancellation RPCs dismiss active snapshots when removed, without changing points. Why: timers survive reloads but canceled timers must not reappear.
- LanguageProvider owns device-local language selection and explicit UI dictionaries; useAsk passes the selected response language without changing stored names. Why: translations must not mutate household data or cause SSR mismatches.
- Custom room originals remain stable; resolve known multilingual room names locally and saved metadata case-insensitively through roomDetailsFor, using authenticated rooms-mode classification for other names. Reuse resolved types in AI context. Why: language switches and recommendations must work even before classification is saved.
- Custom chore/reward creation calls the authenticated price mode before inserting, validates a positive integer and prices only the new entry against existing chores and rewards. Why: automatic pricing must preserve earned points and existing household choices.
- Family profiles store names and relations separately from protected household_members roles; invitations are expiring, single-use and email-bound. Why: self-editable profiles cannot escalate privileges.
- Family profile writes use RLS allowing adult self-edits or same-household admin edits of children; UI uses canEditFamilyProfile. Why: child profile protection must survive direct requests.
- Accept email-bound invitations before household seeding, restoring tokens from the link, session storage or signup metadata; the RPC is idempotent. Why: verification must retain the invited household and protected role.
- Child evidence uses private Storage paths scoped to the submitter and assignment; only the child and household adults can read it. Why: family photos must never be public.
- Chore reservations, named comments and assignments use authenticated RPCs; completion clears reservations and blocks other claimants. Why: family members must not duplicate work or bypass child approval.
- Program-time controls use supportsProgramCycle and exclude ordinary chores and appliance follow-up actions. Why: dusting and emptying a machine do not start appliance programs.
- Personal presence lives on family_profiles and overrides the shared weekly schedule without granting household-edit permissions. Why: each person's whereabouts must be independent.
- Chore sorting derives room/category from multilingual names and resolved household rooms, falling back to General/Other; all lists share filters and duration sorting. Why: existing chores need useful organization without altering stored household data.
- Completed-list visibility expires after 24 hours using timestamps, without deleting ledger or changing recurrence; To do retains last-done details. Why: list cleanup must preserve points and household history.
- Reward proposals use RLS; admin review atomically creates a beneficiary-scoped reward; lists and redemption enforce that scope, and AI reads own history server-side. Why: child requests and preferences must stay personal.
- Now/home suggestions reserve existing chores via claim_chore. Why: selection must share conflict and completion protection with the chore list.
- Filter proposal visibility via visibleRewardProposals: admins see pending only; children see their own results. Why: reviewed child proposals must leave the admin queue.
