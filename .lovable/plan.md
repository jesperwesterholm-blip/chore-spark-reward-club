# Family Chore & Reward Planner — first version

## What you get
A single, mobile-friendly app with three tabs: **Chores**, **Rewards** and **AI Assistant**, plus a points balance always visible in the header.

Each family signs in (email/password or Google) and gets its own private household: chores, rewards and points are saved and shared across devices for that account. New households start with a handful of example chores and the default rewards.

### Chores
- List of household chores showing points, estimated minutes and "last done" (e.g. "3 days ago").
- Add a chore: name, point value, estimated time in minutes, and how often it should be done (e.g. every 7 days) — used to spot overdue chores.
- "Mark done" saves the completion time and adds the points to the balance, with a short confirmation.
- Overdue chores get a gentle badge.

### Rewards
- Default rewards: 30 min screen time, Snack, Cold drink, Weekend candy (with sensible point costs).
- Form to create custom rewards (name + point cost).
- "Redeem" deducts points; disabled when the balance is too low. A short history of redemptions.

### AI Assistant
- Pick available time (10 / 20 / 45 / 60 min), time of day (morning / afternoon / evening) and season (pre-filled from today's date).
- "Suggest chores" returns 3 chores that fit the time, each with a short reason, plus a friendly reminder list of overdue chores.

### Look
Clean and modern: warm off-white background, one cheerful accent color, rounded cards, large tap targets, bottom tab bar on mobile and top tabs on desktop.

## Technical details
- Lovable Cloud tables: `chores` (name, points, minutes, frequency_days, last_completed_at), `chore_completions` (chore_id, completed_at, points), `rewards` (name, cost, is_default), `redemptions` (reward_id, cost, redeemed_at). All rows carry `user_id`; RLS limits every table to its owner; grants per table.
- Balance = sum of completion points − sum of redemption costs, computed in a view or query; redeem goes through a database function that checks balance atomically.
- Default chores/rewards seeded on first visit for a new account.
- Auth: email/password + Google; app routes behind a sign-in guard.
- AI: server function using the Lovable AI Gateway SDK (default text model, Responses surface, structured JSON output) given the chore list with days since last done.
- Tests for the balance/redeem rule and the overdue calculation.

## Optional ideas
- Multiple family members, each with their own balance.
- Recurring weekly schedule and push reminders.
