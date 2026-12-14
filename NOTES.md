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

- **Run `sql/2026-12-14_shared-maps.sql` in Supabase** (asked Dec 14).
  Shared maps need it; the Share map code goes live only after it's run.
- **Decide: should filters narrow a LIST in a shortlist?** Today a chosen
  list ignores the filters entirely (Oct 15 rule, made so Pick together
  guests swipe the same deck as the host). For shortlists that risk doesn't
  exist (friends vote on exactly what's sent), so filters could narrow a
  list there. Asked Dec 10.

## Bugs to look at

- **Shortlist board drops a vote (Mark, Dec 14; he can reproduce it).**
  As a friend voting on a shortlist, Mark voted for TWO places, but the
  session board showed only ONE of them. Not fixed yet, by Mark's call.
  Leads for whoever picks it up:
  - A non-host sees only the places their own vote counted on
    (`voterView` filter in `CuratedResultsBoard.js`), so one missing vote
    = one missing row.
  - The vote-counting RPC (`get_curated_results`, desktop notes folder)
    reads correctly, so check the two other suspects: (1) was the second
    vote actually saved (two "like" rows for that guest in
    `session_swipes`)? (2) did both places load on the board? Rows whose
    venue details don't resolve are silently dropped
    (`.filter((x) => x.v)`).
  - Worth checking whether it only happens on shortlists sent with the
    new "Send all" (Dec 10) or on swiped ones too.

## Next up (requested)

- Nothing queued right now.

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

### Dec 14, 2026 · Add people to a shortlist after it's sent
- Mark: the host should be able to send a shortlist to more people from the
  board. Mocked three ways; he chose all of it together: an "Add" chip
  (person icon) after the faces, AND a cog at the right of the "N people"
  line whose drop-down has "Add people" (the cog is the board's future
  settings home). Both open one "Add people" sheet: Flanit friends not yet
  in the session with Invite (push + Activity item, same as the share
  screen), and the link (copy, share, QR) for people not on Flanit. Host
  only, until a place is decided. Works on the board wherever it's opened.
- The floating + no longer shows on the shortlist board (it clashed with
  "Add"). New `src/lib/fabVisibility.js`: a screen calls `useHideFab()`
  while mounted, since the board opens from three places App.js can't see.
- The invite + link logic now lives once, in `useSessionInvites`
  (`src/components/AddPeopleSheet.js`), shared by the post-send share
  screen and the new sheet. Moved verbatim (98 lines), so the share screen
  behaves exactly as before.

### Dec 14, 2026 · "Decide for us" on the shortlist board
- Mark: bring back the random picker for shortlists. (It existed as "Pick
  for us", but only on the Pick together board, which is hidden since
  Dec 10; the shortlist board never had it.)
- His rulings: it picks only among the places TIED for the most votes, and
  the host still confirms with "We're going here". So the button shows only
  for the host, before deciding, when 2+ places share the top count (with
  "N places tied on N votes" above it). Tapping it highlights the chosen row
  with a "Picked for you" tag and scrolls to it; tap again to re-roll. If
  new votes break the tie, the highlight drops. In `CuratedResultsBoard.js`.

### Dec 10, 2026 · No + on the With friends filter page
- Mark: the floating + sat on top of "Start swiping ▾". Chosen fix (of
  four offered): hide the + on that page only (you're already making a
  shortlist), plus a little extra space under the card. The + comes back
  the moment you leave the page. Switch: the `hidden` prop on
  FloatingActionButton in App.js.

### Dec 10, 2026 · "Send all" on the shortlist's Start swiping button
- Mark: picking places one by one every time is a chore. In a shortlist,
  Start swiping now has a ▾ that SWITCHES the button to "Send all N
  places" (tap ▾ again to switch back). Send all sends the whole pool
  (exactly the "N places available" count above it) and lands on the share
  screen. First version showed a separate light-green box under the button;
  Mark rejected it the same day (people would tap Start swiping instead).
- How: the shortlist IS the host's "like" rows, so it writes a like for
  every place in one go, opens the session, same end state as swiping yes
  to everything. Capped at 30 (`SEND_ALL_MAX` in `src/lib/constants.js`)
  so an unfiltered "All venues" pool can't become a 1,000-place vote.
- Note: from a list, filters don't narrow it (Oct 15 rule), so "send all"
  sends the whole list. See "Waiting on Mark".

### Dec 10, 2026 · Pick together hidden (not deleted)
- Mark's call: for now, groups decide by "Send a shortlist" only. The +
  sheet's fourth option is now "Send a shortlist" and goes straight to the
  filter page (inside a list: "Send [list] out, friends vote", list already
  chosen). The With friends tab shows only the shortlist card, opened.
- One switch brings it all back: `PICK_TOGETHER_ENABLED` in
  `src/lib/constants.js`. Nothing was deleted; Pick together sessions that
  already exist, their links and boards keep working.
- The app's general description (link previews incl. profile invite links,
  the installed app, fallbacks) no longer sells swiping: it now uses the
  homepage's line "Discover together, check in, collect the memories.
  Flanit is you and your friends, unfiltered. No ads, no doomscroll."
  Shortlist link previews were already right and are unchanged.
- Knock-on (Mark: fine for now): the desktop e2e test starts with "Pick
  together", so it fails while this is hidden. It never blocks a push.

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
