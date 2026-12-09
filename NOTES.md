# Flanit notes

The short, shared log for this repo. Plain words, newest first. Every push
(from a cloud chat or the desktop) adds an entry to the log below. The deep
history, product rulings and specs live in Mark's desktop notes folder
(OneDrive "Projects/Swipes": 03-status = what's live, 04-next = the queue,
05-log = full dated history). How to work and push: see `CLAUDE.md`.

## Waiting on Mark

- **Decide whether to make this repo private.** It is public today, so anyone
  can read the code and its history. A check on Dec 9 found no secret keys in
  the code or in any past commit, so nothing has leaked. Private is safer
  going forward.
- **Tidy-up (optional):** the files `.claude-deploy-key` and
  `.claude-deploy-key.pub` in `C:\Users\budgi\swipes-app` are left over from
  the dropped deploy-key plan (Dec 8). If that key was ever added on GitHub
  (repo Settings → Deploy keys), remove it there, then delete the two files.

## Where things stand (Dec 9, 2026)

- Live at https://flanit.co. Recent big changes: "Decide ends on the board"
  (Nov 23: deciding together no longer makes a card by itself; the host can
  turn it into an event from the board).
- Top of the queue (from 04-next): the Back button and tab-tap-to-root
  navigation (its own careful session), the rest of the profile plan (night
  ratings, the public profile), Privacy Policy + Terms (the last launch
  blocker), deleting the old Supabase copies of media now on R2 (stage 4),
  and continuing to break up `App.js`.

## Log

### Dec 10, 2026 · Cloud push setup matches Mark's standard
- Mark's ruling: he no longer pushes from his PC. Every push comes from the
  cloud chat, so there is one writer and nothing collides.
- `CLAUDE.md` gained a "How to push changes for Flanit" section in the same
  shape as Mark's other projects: work in the cloud copy, build and test
  before pushing, push to `main`, explain in plain words.
- New `NOTES.md` (this file) so any chat can pick up where the last one left
  off, and a `sql/` folder where new database changes go, so Mark gets a link
  to each file and knows when to run it.
- Why: Mark wants to work on Flanit from his phone, with Claude pushing
  changes directly, like the Say I Do setup.

### Dec 8, 2026 · CLAUDE.md added (the cloud lane opens)
- The distilled rules for any chat touching the repo: the two lanes, the
  product rulings, copy rules, testing rituals. Pushed as 3e2bc3b.

### Nov 23, 2026 · Decide ends on the board
- Pushed as 2ce1d8c. Full detail in the desktop notes (05-log).
