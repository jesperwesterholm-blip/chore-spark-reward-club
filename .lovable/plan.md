# Family Chore & Reward Planner — first version

## What you get
A simple, easy-to-use app with four tabs: **Chores**, **Rewards**, **AI Assistant** and **Household**, plus the points balance always visible at the top. Plain white background, one friendly accent color, big buttons, works the same on phone and desktop.

Each family signs in (email/password or Google) and gets its own private household, saved across devices.

### Household profile (set up on first visit, editable later)
- Home type (apartment / house), number of rooms and which rooms (kitchen, bathrooms, bedrooms, garden, garage…).
- Living alone or with others, family size, kids (and ages), pets (type).
- Weekly availability: for each day, mark time blocks as **At home**, **At work/school** or **Away**. The AI only suggests chores for times you're at home.

### Chores
- List showing points, estimated minutes, how often it should be done and "last done".
- Add a chore manually (name, points, minutes, frequency) or tap **"Suggest chores for my home"**: the AI proposes a starter chore list fitting the profile, each with a suggested frequency and points; you pick which to keep.
- "Mark done" saves the time and adds points. Overdue chores get a gentle badge.

### Rewards
- Defaults: 30 min screen time, Snack, Cold drink, Weekend candy.
- Anyone can create a custom reward; it is saved in the household's reward list for everyone to choose from.
- **"Balance points with AI"**: the AI suggests fair points per chore (based on effort, time and household size) and fair costs for rewards. You review and accept or adjust.
- Redeem deducts points (disabled if not enough), with a short history.

### AI Assistant
- **Right now**: pick available time (10 / 20 / 45 / 60 min); time of day and season are filled in automatically. Get 3 suggested chores with short reasons, plus friendly reminders for overdue ones. If your schedule says you're not home now, it tells you and suggests the next good time instead.
- **When I get home**: while you're at work or away, see a short list of what needs doing once you're back, based on your schedule (e.g. "Home at 17:00 — you'll have about 40 min before dinner: empty dishwasher, take out trash"). Shown on the Chores tab too when you're not home.
- **Plan for an event**: choose "Guests coming", "Going out" or "Vacation" and the date. The AI creates a short checklist (e.g. clean guest bathroom, take out trash, water plants, empty fridge) that you can add as one-off chores.

## Technical details
- Cloud tables (all owner-scoped by `user_id`, RLS + grants): `household_profiles` (home_type, rooms jsonb, people_count, kids jsonb, pets jsonb), `availability` (weekday, start, end, status), `chores` (name, points, minutes, frequency_days, one_off, due_date, last_completed_at), `chore_completions`, `rewards` (name, cost, is_default), `redemptions`.
- Balance = completion points − redemption costs; redeem via a database function that checks balance atomically.
- Auth: email/password + Google; app behind a sign-in guard. Defaults seeded on first visit.
- AI: server functions using the Lovable AI Gateway SDK (default text model, structured JSON output) for: starter chores, points/cost balancing, right-now suggestions (given profile, availability, current time, chore history) and event checklists.
- Tests for balance/redeem, overdue calculation and the "at home now" check.

## Optional ideas
- Separate profiles and balances per family member.
- Reminder notifications.
