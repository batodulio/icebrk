# IceBrk

**Bonding made simple.**

This README exists so that any AI assistant (Claude Code, Claude in chat, etc.) or new contributor working on this codebase has the full picture of what IceBrk is, who it's for, and how it should look, sound, and be built — without needing to be re-briefed every session.

---

## What IceBrk is

IceBrk is a web-based SaaS platform for customizable icebreaker and party games, built for **corporate events, schools, and everyday gatherings**. Hosts pick a game from a library, customize it to their group in minutes, and run it live — no planning from scratch, no juggling separate apps for timing and scorekeeping.

**Vision statement** (use this language, or close paraphrases, in any user-facing copy):
> "We're all about genuine connection and fun. Create instant bonding and memories with friends, zero setup needed!"

**Mission / why this exists:**
IceBrk exists to remove the friction between people and connection. Too often, real bonding gets lost in the busywork of planning, the search for "the right icebreaker," or the awkwardness of a room full of strangers. Every feature built should serve one outcome: helping people laugh together, open up, and walk away with a memory worth keeping — whether that's a team of coworkers, a classroom of students, or a group of friends at a party.

**Target audience:** Corporate events, schools, and everyday gatherings.

**Contact:** icebrkmnl@outlook.com / icebrkmnl@gmail.com

---

## Product architecture: the 3-tab game module

Every game in IceBrk is a self-contained module wrapped in the shared `GameShell`, with the same two tabs. A host who learns one game can run any of them.

1. **Customize Game** — questions, prompts, rosters, and theme, set up beforehand. The host utilities (timer, roster/team setup, color theme) live here, built once in `src/games/shared` and reused by every game rather than rebuilt per game.
2. **Play Arena** — the live surface projected or shared during the event.

**Brkout Room** — every game can open one from the bar above its tabs. Players join at `/join` with a 4-character code, no account needed, and the same room follows the host from game to game. A game publishes what phones may see with `usePublishToRoom(view)`, reads players and their answers with `useHostRoom()`, and gets a player screen in `src/rooms/PlayerScreen.tsx`. Keep secrets (a Jeopardy answer, the lie) out of the view until the host reveals them.

*(The original plan called for a third Utilities tab; in practice the utilities read better inside Customize, so shipped modules have two.)*

### Game library (planned, in build order)
1. **Jeopardy** — customizable trivia board *(already built — original proof of concept used a Batman theme; production version uses IceBrk branding)*
2. **Would You Rather** — chosen as game #2; no scoring logic needed, simplest possible second build
3. Two Truths and a Lie
4. Bingo
5. Scavenger Hunt
6. (library continues to grow from here)

---

## How this gets built

The library and the architecture grew together, one validated step at a time. All five original games shipped, accounts arrived, hosting spent August–December 2026 on Azure, and in December 2026 it moved to **Vercel for hosting and Supabase for the database, both on free tiers.**

### Current architecture

```
push to GitHub
  → Vercel build          lint · typecheck · vite build   (a failing check blocks the deploy)
  → Vercel CDN            serves dist/; any other path → index.html for react-router
  → Vercel Function       api/index.js runs the Express app in server/app.js for every /api/* request
      ├── sign-in         username + password (scrypt), then IceBrk's own signed HttpOnly cookie
      └── supabase-js     HTTPS to Supabase Postgres with a server-only secret key
```

| Layer | What runs there |
|---|---|
| **Repo** | GitHub `batodulio/icebrk`. Vercel deploys `main` to production and gives every other branch a preview URL |
| **Host config** | `vercel.json`: Vite preset, the build gate, `/api/*` rewrite, SPA fallback, security headers, function region `sin1` (Singapore) |
| **Auth** | Username + password: `/api/auth/signup` stores a salted scrypt hash in `public.hosts`, `/api/auth/login` checks it. Both set a 30-day HMAC-signed HttpOnly session cookie. Accounts hold no email, so there is no self-serve password reset yet |
| **API** | Express in `server/app.js`, wrapped as one Vercel Function by `api/index.js` — `/api/auth/{signup,login,logout,me}`, `/api/settings/:gameId`, `/api/images` (Jeopardy clue pictures), `/api/rooms` (Brkout Rooms, in `server/rooms.js`), `/api/healthz`; 64 KB settings cap, 300 KB per picture, 120 req/min per caller, 20 log-in or sign-up tries per 15 min |
| **Database** | Supabase Postgres, reached over Supabase's Data API with `@supabase/supabase-js` |
| **Schema** | Accounts in `public.hosts`; one `public.game_settings` table for all six games and `public.clue_images` for clue pictures, both keyed on the host id; see `db/supabase-schema.sql` |
| **Brkout Rooms** | `public.rooms` and `public.room_players`. Phones poll every 2 s and the host's screen every 1.5 s; Realtime would put Supabase in the browser, which the CSP and the server-only key rule out. Each host and player holds a random key, stored as a SHA-256 hash. Rooms expire 12 hours after opening and hold 50 players |
| **Isolation** | Every query filters on the user id from the signed cookie. RLS is on with no policies and the public roles have no grants, so Supabase's publishable key reaches nothing |
| **Secrets** | None in code. Vercel environment variables hold `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `SESSION_SECRET`; see `.env.example` |
| **Local** | `npm run dev` for front-end work (it passes `/api` to `npm start` on port 8080 when that is running); `npm run build && npm start` runs `server/local.js`, which serves dist/ and the API together using `.env.local` |

**Cost: $0/month** on Vercel Hobby and Supabase Free.

### Known constraints of the free tiers

- **Supabase Free pauses a project after a week with no activity.** Restore it from the Supabase dashboard; the data stays.
- **Rate limits are per function instance.** Vercel can run several copies of the API at once, each counting on its own, so the limits slow a runaway client rather than enforce an exact quota.
- **Vercel Hobby is for non-commercial use.** Charging for IceBrk would mean moving to Pro.
- **Vercel Hobby includes 1M function calls a month.** Every poll from a Brkout Room is one call: a 30-player, 30-minute game uses about 28,000, so the free tier covers roughly 35 games like that each month.

### Setting up an environment

Do these once per Supabase project. 

**1. Supabase database**
- Create a project in the **Southeast Asia (Singapore)** region, next to the Vercel function in `sin1`.
- SQL Editor → paste `db/supabase-schema.sql` → **Run**. It is safe to run again after every update to that file, and keeps all saved data. Nothing else needs setting up in Supabase.

**2. Vercel**
- Import the GitHub repo. `vercel.json` sets the build, so the defaults are right.
- **Settings → Environment Variables** (Production and Preview): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSION_SECRET`. See `.env.example` for where each comes from.
- Redeploy, then open `/api/healthz` and create an account to confirm.

### What is deliberately absent

No Stripe, Resend, Sentry, Realtime, or Storage yet. Add them when a real need appears, not before.

---

## Brand identity

IceBrk's visual identity is **fun, colorful, casual, and high-energy** — closer to a game show or party invite than a corporate SaaS dashboard. This replaced an earlier corporate/editorial branding system (navy blue, serif type, subtle dotted rings) that no longer represents the brand — never default back to that look.

### Colors

Primary quartet — bold, saturated, full opacity. Use at least 2-3 of these four together in any hero section or key visual:

| Color | Hex | Role |
|---|---|---|
| IceBrk Blue | `#1A56C4` | Primary / brand anchor |
| Energy Orange | `#FF7A1F` | Primary / CTAs |
| Sky Blue | `#1E9BE6` | The logo's blue / hero |
| Vitality Green | `#12B35B` | Success / correct answer |

Secondary / celebration accents (badges, timers, team colors):

| Color | Hex | Role |
|---|---|---|
| Sunshine Yellow | `#FFD23F` | Energy accent / timers — pairs with Ink text, never white |
| Playful Purple | `#8338EC` | Variety accent / team colors |

Neutrals:

| Color | Hex | Role |
|---|---|---|
| Ink | `#0B1F42` | Body text / headings (never pure black) |
| White | `#FFFFFF` | Page background, so the bright colors do the talking |

Ink text goes on orange, sky, green, and yellow; white text on blue, purple, and ink. **Each game owns one color**, set in `src/games/shared/gameCatalog.ts` and used for its library tile and its page: Roulette sky, Would You Rather orange, Jeopardy purple, Bingo yellow, Two Truths blue, Scavenger Hunt green. Players appear as IceBrk characters (`PlayerAvatar` in `src/components/Mascot.tsx`); a name always gets the same one.

### Typography

- **Display / headings:** Baloo 2 — bold, rounded, high-personality (weights 500–800)
- **Body / UI:** Poppins — geometric, clean, friendly (weights 400–700)
- Never use serif fonts or thin/light weights. Keep type bold (600+) on any colored background for legibility and energy.

```html
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
```

### Shape language

Bold confetti energy, not subtle corporate texture:
- **Confetti blobs** — solid filled circles at 80–100% opacity, bleeding off card/section corners
- **Scattered dots & triangles** — small, mixed-color, near CTAs and celebratory moments (never near body text)
- Never use low-opacity (6–15%) decorative shapes, dashed hairline rings, or sharp corners. Round every corner (buttons, cards, containers).

### Components

- **Buttons:** speech-bubble shaped like the logo (three round corners, one tight), bold fill, bold text (weight 700). Primary = Energy Orange with Ink text; Success = Vitality Green; Accent = Energy Orange; Energy = Sunshine Yellow fill with Ink text; Outline = transparent with a 3px bold border (never a thin hairline)
- **Tags/badges:** pill-shaped, bright solid fills (never pale tints)
- **Game cards:** bold color fill + 1–2 confetti blobs bleeding off corners + pill-shaped status badge
- **Celebration moments** (correct answer, game complete): bold fill background + 3–4 scattered confetti blobs/dots + large Baloo 2 headline

### Accent strategy — when to use which color
- **Vitality Green:** correct answers, completed games, success badges, positive-motion CTAs ("Start game")
- **Energy Orange:** primary CTAs, "Customize" actions, high-energy moments
- **Sunshine Yellow:** timers, countdowns, urgency states, celebratory badges
- **Playful Purple:** team colors and alternate category tags when more than 4 distinct colors are needed

---

## Brand voice & positive scripting

This is a hard rule, not a style suggestion: **positive scripting only.**

- **Never use negation words** in headlines, UI copy, or marketing language: no, zero, less, can't, without, etc.
- Say what IceBrk *does*, not what it removes or eliminates.
- Casual, warm, emotion-first tone — like a fun friend hosting the party, never a vendor pitching enterprise software.
- Lead with connection, fun, and memories — not features or specs.
- Filipino-inclusive identity is part of the brand's origin story (e.g. the `icebrkmnl` email handle, "no pakulo" language) — this local flavor is a feature, not something to dilute into generic corporate voice.

| ✅ On brand | ❌ Avoid |
|---|---|
| "Create instant bonding and memories with friends, zero setup needed!" | "Eliminate the hassle of awkward, unproductive team-building sessions." |
| "Bonding made simple." | "Built on Trust. Designed to Last." |

If you (the AI assistant) catch a draft using a negation word in user-facing copy, rewrite it before presenting it — don't wait to be asked.

---

## Working conventions

- **Match the live architecture** described above: React SPA on Vercel, the Express API in `server/app.js` running as a Vercel Function, username + password sign-in via `/api/auth`, Supabase Postgres behind `/api`. Guest play stays session-local in `sessionStore`; signed-in hosts sync through `useCloudSync`.
- **Keep credentials out of the codebase and the browser.** `SUPABASE_SECRET_KEY` and `SESSION_SECRET` live only in Vercel's environment variables. The browser talks to `/api` and never to Supabase, so no Supabase key belongs in a `VITE_` variable. If a change seems to need a key in client code, that is a signal the approach is wrong.
- **Every game follows the 2-tab pattern** (Customize Game / Play Arena) inside `GameShell` — don't introduce a different structure for a new game without a strong reason.
- **Utilities (Timer, Team Setup, Scorecard) are shared, not duplicated** — when adding a new game, reuse the existing utility components/logic rather than rebuilding them.
- **Apply the brand system automatically** to anything user-facing (UI, copy, marketing assets) without needing to be re-asked each time — colors, fonts, shape language, and positive-scripting voice should be the default, not an afterthought.
- **Don't reintroduce the old corporate branding** (navy blue anchor, serif type, low-opacity dotted rings) — it has been fully superseded.

---

*Last updated: December 30, 2026, when username + password accounts and the per-game colors arrived. Source of truth lives in the IceBrk Notion workspace (🧊 icebrk teamspace) — this README is a synced summary for AI assistants and contributors working in this repo.*
