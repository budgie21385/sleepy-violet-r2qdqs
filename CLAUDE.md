# Flanit — read this before touching anything

Flanit (flanit.co) is a Melbourne venue-discovery and social app. CRA React +
Supabase + Vercel + Cloudflare R2. Mark is the only human; field tests run on
real accounts (Mark, Resha, SayIdo). Pushing to main DEPLOYS TO PRODUCTION.

## The two lanes (coordination rules)

- A DESKTOP Cowork session works on Mark's machine. It holds things you don't:
  the canonical notes folder (OneDrive "Projects/Swipes": doctrine, dated log,
  specs), the SQL files Mark runs by hand in Supabase, the Playwright e2e
  suite, and the design history. Big or doctrine-touching work belongs there.
- CLOUD sessions (this file is mainly for you): small, self-contained fixes
  only. ONE WRITER AT A TIME is Mark's standing rule — always pull before
  working, never force-push, and if Mark mentions another session is active,
  stop and ask.
- SQL/schema changes: you cannot run them. Write the .sql, show it to Mark,
  he runs it in the Supabase SQL editor. Never assume a migration has run.

## Non-negotiable product law (Mark's rulings; do not re-litigate)

1. ONE OBJECT: check-in, plan, event, album are the same "night" object in
   different tenses. Tense derives from the CLOCK (lib/checkins nightTense):
   coming_up → now at the start time → past at ~4am. Tense is never a stored
   status. No "end night" buttons.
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
