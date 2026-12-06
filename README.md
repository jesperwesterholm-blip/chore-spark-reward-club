# Chore Spark

A fullstack family chore and reward web application powered by Generative AI and hosted on AWS EC2.

**Live Application:** https://13-51-109-25.sslip.io

## Core Features
- **AI Household Assistant (Google Gemini):** Generates custom starter chores, recommends 3 quick tasks based on available minutes, balances point values, classifies rooms, and suggests rewards.
- **Automatic Chore Translation:** Translates user-created chores in real time across 5 languages (English, Swedish, Spanish, French, and German).
- **Household Roles & Rewards:** Supports email/password and Google OAuth login via Supabase with role-based permissions (`admin`, `adult`, `child`), point tracking, and reward redemption.

## Tech Stack & AWS Setup (Level 3)
- **Frontend & Backend:** React, TypeScript, TanStack Start, Vite, Nitro (`node-server`)
- **Database & Auth:** Supabase (PostgreSQL + Supabase Auth)
- **Generative AI:** Google Gemini API (`gemini-3.5-flash-lite`)
- **Cloud & Web Server:** AWS EC2 (`eu-north-1`), Nginx reverse proxy, HTTPS via Certbot & `sslip.io`, and Linux `systemd` (`chore-planner.service`)

## Environment Variables
Create a `.env` file in the project root:
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_google_gemini_api_key
```

## Build & Run
```bash
npm install
NITRO_PRESET=node-server npm run build
node .output/server/index.mjs
```
