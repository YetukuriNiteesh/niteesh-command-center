# Niteesh Command Center

A personal productivity operating system built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Lucide Icons**, **Framer Motion**, and **Supabase (PostgreSQL + Auth + RLS)**.

## Features Implemented

1. **Dashboard**: Live local time (`Asia/Kolkata` default), personalized greeting, motivational quote, Today's Progress circular indicator, Study Hours, Upcoming Exam countdown, Weekly & Monthly Targets, Streaks, Today's Schedule, Priority Tasks, and transparent Productivity Score.
2. **Today Planner + Priority Matrix + Smart Planner**: Chronological time-blocking, overlap detection warning, drag-and-drop reordering, reusable daily templates, Move Unfinished to Tomorrow, Plan Tomorrow, Eisenhower 4-quadrant Matrix, and deterministic Smart Daily Planning Assistant.
3. **Weekly & Monthly Planners**: Monday–Sunday 7-day grid, quantitative weekly targets, carry-forward, study hours by subject, weekly review, monthly goals/milestones/reflections, and `Monthly Goal → Weekly Target → Daily Task` synchronization.
4. **Exam Management System**: Live countdowns with urgency colors (Green >30d, Yellow 15–30d, Orange 7–14d, Red <7d, Gray completed), syllabus & revision checklists, weak topics, mock test scores, practice question counter, and deterministic **Generate Preparation Plan** wizard.
5. **Subject Workspaces**: Custom B.Tech CS subjects, syllabus tracking, weak topics, study hours, related tasks, and exams.
6. **Focus Mode**: Pomodoro, Short/Long Break, Deep Work, and Custom timers; tab-switch & page-refresh accurate; fullscreen mode; optional Web Audio notification; automatic session logging.
7. **Coding Practice Tracker**: Manual problem logging (Codeforces, LeetCode, HackerRank, CodeChef), 16-week contribution heatmap, difficulty & topic distribution, coding streak, and revision queue.
8. **Goal Management & Habit Tracker**: Hierarchical goals (daily to long-term) with milestones and archiving; monthly yes/no and quantity-based habit grid with streaks.
9. **Notes, Farming Research Workspace & Calendar**: Auto-saving Markdown notes with search/tags/pinning; dedicated Farming Research workspace; Day/Week/Month unified calendar with rescheduling.
10. **Analytics, Daily Review & Settings**: Real-data Recharts visualizations with date range filters, end-of-day review with auto-metrics, Global Search (`Ctrl+K`), Floating Quick-Add (`+`), Dark Red & Black / Light mode, JSON/CSV export & JSON import.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Supabase credentials (optional for local-only mode, required for cloud auth & database sync):
   ```bash
   cp .env.example .env.local
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run `supabase/migrations/001_initial_schema.sql`.
3. In **Authentication → URL Configuration**, set:
   - **Site URL**: `http://localhost:3000` (or your Vercel production URL)
   - **Redirect URLs**: `http://localhost:3000/auth/callback` and `https://your-vercel-domain.vercel.app/auth/callback`
4. Copy your **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`) and **anon public key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) into `.env.local`. Never put the `service_role` key in frontend code.

## Production Build & Vercel Deployment

```bash
npm run build
npm start
```

To deploy on Vercel:
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in [vercel.com](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_APP_URL` in Vercel **Project Settings → Environment Variables**.
4. Deploy!
