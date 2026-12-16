# Flanit — read this before touching anything

Flanit (flanit.co) is a Melbourne venue-discovery and social app. CRA React +
Supabase + Vercel + Cloudflare R2. Mark is the only human; field tests run on
real accounts (Mark, Resha, SayIdo). Pushing to main DEPLOYS TO PRODUCTION.

## How to push changes for Flanit

**Repo:** github.com/budgie21385/sleepy-violet-r2qdqs, branch `main`. It is
currently PUBLIC (anyone can read the code and its history). If it isn't
attached to this chat yet, ask Mark to add it with push access, then clone
it. Read `NOTES.md` first: it says what changed recently and what is
waiting on Mark.

**How you work:**
1. Make changes in your cloned copy, never on Mark's computer directly (even
   when his desktop is connected to the chat). Run `git pull` before you
   start.
2. Test before pushing. There is no TypeScript here; the production build is
   the check. Run `npm ci` once, then `CI=true npm run build` (strict, like
   Vercel: warnings fail it) and `npx react-scripts test --watchAll=false`
   (unit tests). The build rewrites `public/version.json` and `src/buildId.js`;
   don't commit those two. There is no copy of the live database to test
   against, so check SQL by reading it carefully.
3. Commit with a short, clear message saying what changed and why.
4. Push to `main` (never force-push). Then check that the deploy went
   green: `gh api repos/budgie21385/sleepy-violet-r2qdqs/commits/<sha>/status`
   (Vercel) and `.../check-runs` (the GitHub tests). Then tell Mark in plain
   words what changed and anything he needs to do.

**What a push does:**
- App: Vercel rebuilds automatically on every push to `main` (about 1 to 2
  minutes) · live at https://flanit.co. The website, the `api/` functions
  and `middleware.js` all ship together. If the Vercel build fails, the old
  version stays live.
- Background jobs: no separate worker. Supabase (pg_cron) calls
  https://flanit.co/api/cron every 10 minutes for reminders and nudges. The
  code in `api/cron.js` deploys with the app; the schedule itself lives in
  Supabase and only changes by SQL. A GitHub Action also runs the tests and
  build on every push (a red X means don't trust that commit).
- Database: NOT automatic. Mark runs new SQL by hand in Supabase's SQL
  Editor. Put each new file in `sql/`, named `YYYY-MM-DD_what-it-does.sql`,
  give Mark the GitHub link to it and tell him when to run it (usually
  BEFORE pushing code that depends on it). Migrations must be safe to run
  twice (`if not exists`, `create or replace`, `drop policy if exists` then
  create) and are never edited after they've run: fix forward with a new
  file. Older SQL lives in the desktop notes folder; never assume any SQL
  has run until Mark says so.
- Mark's computer: Mark no longer pushes from his PC (his ruling, Dec 10):
  every push comes from a cloud chat. His copy at
  `C:\Users\budgi\swipes-app` does NOT update itself, so if he or a desktop
  session ever works there, `git pull` in that folder first.
  Secret keys live in Vercel's dashboard (Settings → Environment
  Variables); a new one is a click-by-click job for Mark.

**Rules:**
- Never put secret keys or passwords in chat or the repo. Server keys only
  ever come from `process.env` (Vercel). The only keys allowed in browser
  code are the public ones: `REACT_APP_*`, the Supabase anon key, the
  Turnstile site key, the VAPID public key. SQL files get placeholders
  (e.g. `<CRON_SECRET from Vercel>`), never the real value. The repo is
  public, so anything committed is visible to the world forever.
- Mark is not technical: explain in plain words, check with him before
  building anything big, and give click-by-click steps when he needs to do
  something.
- Keep `NOTES.md` up to date: every push adds a dated entry at the top of
  its log (what changed and why), and anything Mark still has to do goes
  under "Waiting on Mark". That is how a later chat picks up where we left
  off.

## The two lanes (coordination rules)

- A DESKTOP Cowork session works on Mark's machine. It holds things you don't:
  the deep notes folder (OneDrive "Projects/Swipes": doctrine, dated log,
  specs), the older SQL files, the Playwright e2e suite, and the design
  history. Big or doctrine-touching work belongs there. It does NOT push:
  since Dec 10 only cloud chats push to `main` (Mark's ruling).
- CLOUD sessions (this file is mainly for you): small, self-contained fixes
  only. ONE WRITER AT A TIME is Mark's standing rule — always pull before
  working, never force-push, and if Mark mentions another session is active,
  stop and ask.
- SQL/schema changes: you cannot run them. Write the .sql (see "Database"
  above), show it to Mark, he runs it in the Supabase SQL editor.

## Non-negotiable product law (Mark's rulings; do not re-litigate)

1. ONE OBJECT: check-in, plan, event, album are the same "night" object in
   different tenses. Tense derives from the CLOCK (lib/checkins nightTense):
   coming_up → now at the start time → past at ~4am. Tense is never a stored
   status. No "end night" buttons. Every tense can collect photos ("Add
   photos" on the card; first photo = the album). ONE PEOPLE LIST per night:
   coming up = guest list / RSVP, now = who's here, past = who was there;
   the same people are the album's members. (Guest list for non-members is
   not built yet.) Plain-words version: NOTES.md "How Flanit works".
2. DECIDE ENDS ON THE BOARD (Nov 23, reversed an earlier doctrine): a session
   decision creates NO card, NO tags, touches NO map. The board + banner is
   the plan; pushes deep-link to /s/<sessionId>; the card is opt-in via the
   board's "Make it an event ›" (host only, prefilled form, every toggle
   visible). Do not resurrect auto-birth.
3. TWO POPULATIONS: members can be told by the app (pushes, tags, drawer);
   ANON guests can never be auto-told anything — the share link IS their
   channel. Any people-list must show the split honestly (anons by name next
   to the link). auth anon flag via get_session_participant_kinds RPC.
4. A PICKED LIST IS THE POOL: list-seeded sessions bypass all filters, and
   whatever constrained the host's pool must ride the session row as
   filters.viewVenueIds — guests rebuild from the row. The shared deck
   grammar lives in src/lib/pool.js. USE IT; never fork host/guest pool
   logic. match_sessions.list_id stays NULL (legacy uuid column; writing a
   list id broke every custom-list session once).
5. PRESENCE IS THE TOGGLE, NOT THE TIMESTAMP — and never negative-age: every
   freshness check (now - ts < window) MUST clamp age >= 0 or future plans
   read as "here now".
6. FIXED OVERLAYS PORTAL TO document.body. The app shell is the scroll
   container; anything fixed rendered inline inherits iOS scroll-chaining
   bugs. Sheets get max-height + overflow-y-auto + overscroll-contain.

## Copy rules

- EM-DASHES ARE BANNED in all user-facing copy. Replace with ". " or "·".
- No logos/wordmarks on forms, modals or sign-in surfaces, ever.
- The homepage serves AT "/" via edge middleware + the flanit_in cookie;
  sign-in happens in the homepage's own modal. Don't add landing screens.
- "night" as a user-facing word is being phased out where it reads
  evening-only (accordion says "Visits"); don't add new user-facing "night"
  copy without checking the notes.

## Engineering rituals

- Verify every touched file parses before handing anything over.
- Unit tests: npm test (src/lib/pool.test.js, venueOpenAt.test.js — the
  regression diary). Any pure-logic field bug you fix gets an assertion
  added as part of the fix.
- E2E (desktop lane only): npm run test:e2e — two-browser host+guest session
  smoke; needs SUPABASE_SERVICE_ROLE_KEY env + seeded robots (e2e.host/
  e2e.guest@example.com, list "E2E Coffee").
- CI: GitHub Action runs tests + build on push (early warning only; Vercel
  deploys independently, but a failed Vercel build never goes live).
- TDZ is this repo's recurring trap: check declaration order when adding
  component-level consts that reference each other.
- Known z-index ladder: screens ≤2000 (settings 1500), venue card 3100/3700,
  sheets 3300, Plan chooser 3700, mapFull 3800, ListPicker 3850, lookup
  3900, CheckinForm 4000, scheduler 4200. Don't invent new layers casually.

## When unsure

The canonical spec is the desktop notes folder (03-status = shipped truth,
04-next = queue + doctrine, 05-log = dated history). If a change feels like
it contradicts anything above, it probably re-fights a settled ruling: ask
Mark instead of choosing, and keep the change small.
