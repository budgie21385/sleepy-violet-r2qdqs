# Flanit notes

The short, shared log for this repo. Plain words, newest first. Every push
(from a cloud chat or the desktop) adds an entry to the log below. The deep
history, product rulings and specs live in Mark's desktop notes folder
(OneDrive "Projects/Swipes": 03-status = what's live, 04-next = the queue,
05-log = full dated history). How to work and push: see `CLAUDE.md`.

## Waiting on Mark

- **Talk about email flows.** Mark asked to be reminded (Dec 24). Raise it
  next time he's planning. Linked idea, not decided: after a guest RSVPs
  on the invite page, offer "add your email for changes and a reminder".
  That would change the rule that the app never messages guests.
- **Try the new invites on your phone (Dec 24):** make a plan for a future
  day, open it, tap the cog, and under "Invite design" tap Plain,
  Darkroom, Magazine and Contact sheet in turn. Then "Your photo behind
  it" → Add. Check the top of the card, the Guest list, and the invite
  link opened in a private browser window. Say what looks off.
- **Try an invite on your phone:** make a plan for a future day, tap
  "Add your own design", and check the pinch-to-zoom on "Fit it" (only
  drag and the slider could be tested off a phone). Then say whether the
  invite should stay on the card after the day has passed.
- **Plan set-up, invites and RSVPs: four decisions left** before stage 3
  (`docs/briefs/2026-12-22_plan-setup-invites-rsvps.md`, "Decisions still
  open"). Answered Dec 22: ONE link for invite + photos; invite shape is
  one tall 4:5. Still open: what happens to the stored "event" switch,
  whether "maybe" lands in Coming up, who can see replies, and whether a
  clashing invite and album template is fine.
- **Try Contact sheet on one of your own nights** (cog → Look → Contact
  sheet), one with photos and one without, and say if anything looks off.
  Things to eyeball: the red line around the card, the handwriting for
  long titles, the red box on the right photo, a caption tag, the tile on
  your profile.
- **Try Magazine on one of your own nights** (cog → Look → Magazine), one
  with photos and one without, and say if anything looks off. Things to
  eyeball: white words on the cover photo, the pull quote, a caption under
  a photo, the tile on your profile.
- **Try Darkroom on one of your own nights** (cog → Look → Darkroom) and
  say if anything looks off.
- **Decide whether to make this repo private.** It is public today, so anyone
  can read the code and its history. A check on Dec 9 found no secret keys in
  the code or in any past commit, so nothing has leaked. Private is safer
  going forward.
- **Tidy-up (optional):** the files `.claude-deploy-key` and
  `.claude-deploy-key.pub` in `C:\Users\budgi\swipes-app` are left over from
  the dropped deploy-key plan (Dec 8). If that key was ever added on GitHub
  (repo Settings → Deploy keys), remove it there, then delete the two files.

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

Mark's next three topics (Dec 16), each a design conversation before any
build:
1. **Different album designs** (how a night's photos look). Decided Dec 16:
   per-night THEMES (a whole look: layout, photo treatment, type,
   decorations) + a headline and line under it + photo captions; the HOST
   decides all of it; the same look carries through coming up, now and
   been; photos are never changed (display only, originals untouched);
   layouts arrange themselves; today's plain grid stays the default. First
   two themes: "Darkroom" (prints, B&W + light leaks, marker captions,
   binder strip; from Mark's scrapbook reference) and "Magazine" (serif
   masthead, editorial spread, pull quote). Mock-ups on the design canvas:
   https://claude.ai/artifact/Y64X35S3YKuRSYUVsmq3ei. **Darkroom v1 BUILT
   Dec 16** (see the log): the card, the cog's Look section, captions.
   **Magazine v1 BUILT Dec 17** (see the log). Still to do for looks: the
   profile FEED (a friend's profile as a feed of their nights, each post
   the night's card in its look; designed on the canvas), the look on the
   Been list and the guest (no-account) album page.
2. **Getting a feed happening** (the Feed tab was discussed Dec 16 and held
   back for now: Activity = about you, Feed = what friends are up to; risk
   of an empty feed with few users, so mix in filler and keep Map as the
   opening tab until there's enough going on).
3. **RSVP** (the "guest package" in the desktop notes, 04-next: public
   invite page, anon RSVP, guest list, cover image, Who back in the form).

- **Shared maps: a place to see yours and switch a link off** (Profile,
  probably). The database supports it already (`revoked`).

## Design direction (Mark, Dec 16): the app should look like the homepage

The homepage (`public/home/index.html`) is the brand. The app (olive
#455d3b, cream #fdf6f0, Inter) should come to look and feel like it.
Rules for any chat doing design:

1. **Kit first.** Before touching screens, capture the homepage as a design
   system: colours (deep green #1a3025, off-white #fdfbf9, lime #90f972,
   pink #D64FD1), type (League Spartan for UI, League Gothic for big
   headlines, More Sugar for hand-written notes), buttons, cards, chips,
   icons, spacing, and how the words sound. Every screen is built from it.
2. **Journeys, not single screens.** Design what people actually do, start
   to finish, today's version next to the new one: first open + sign in;
   find a place on the map, open its card; check in (coming up / now /
   been); Activity, open a friend's night; your profile and a friend's.
3. **Restyle the inside, keep how it works.** Same flows, same pop-ups,
   same places for buttons (lesson, Dec 16: don't invent new ways for
   things to open). If a flow should change, ask Mark as its own question.
4. **Canvas first.** Mock it up on a design canvas, Mark reacts, then
   build. Nothing goes live until Mark says so.
5. **Small steps.** One area per push (e.g. tab bar + buttons, then cards,
   then the map), each checked on Mark's phone before the next.
6. **Show, don't describe.** Screenshots of apps Mark likes are the fastest
   way to the feel (his scrapbook picture set Darkroom's direction).
7. **Watch real people.** Field-test with Resha / SayIdo; note where people
   pause or get lost.
8. **Write it down.** Settled design decisions go in this section, so every
   later chat follows them instead of reinventing them.
9. **Existing laws still hold:** no em-dashes in copy; no logos on forms,
   modals or sign-in; fixed overlays portal to body; the z-index ladder in
   CLAUDE.md. Phone first: 390px wide, touch targets 44px+, readable
   contrast. Night looks (Darkroom) are per-night skins INSIDE the card;
   the app restyle is the frame around them.

**The kit (Dec 17):** the homepage is captured as the "Flanit" design
system: https://claude.ai/artifact/RrUEH6dftdgyrjfNoqhXH4 (colours, type,
spacing, parts with live previews, how the words sound). Any chat can open
it by that link or by asking for "the Flanit design system". Mock-ups,
today next to new: https://claude.ai/artifact/K8xxaRyYgF7yQxoDni8W9J
(one page per journey; Profile is done).

**Settled so far (Mark, Dec 17):**
- Page is off-white #fdfbf9, every word deep green #1a3025. Lime #90f972
  is only for the one thing to tap and for "happening now" (the +, the
  camera badge, "on now", "You're invited"). Pink #d64fd1 only as bold
  capitals 16px and up (month names). Lime is never used for words on
  off-white.
- Fonts: League Spartan for screen titles (heaviest) and labels; League
  Gothic for the name of a place or visit, counts, and lower-case button
  words; Atkinson Hyperlegible for reading; the hand-written face only for
  small asides ("you're #2"). More Sugar isn't in the code, so the hand
  face is Patrick Hand for now.
- Chosen chip = deep green fill. Cards in the page = white, 18px corners,
  a faint green line, no shadow. Photos have square corners.
- A profile photo is a tilted square print; small faces in rows stay round.
- Scrapbook touches (tilt, hand-writing) only on headers, welcome and
  empty moments; lists, forms and the map stay straight.
- No emoji in the app's own words (people's own list emojis stay).
- In code: the four font classes are `fl-display`, `fl-gothic`, `fl-body`,
  `fl-hand` in `src/styles.css`; colours are written inline as Tailwind
  values. Restyle one area per push; the old olive look stays elsewhere
  until its turn.
- Section names inside a screen or sheet ("Top friends", "A night out",
  "Incoming") are pink capitals, 16px bold (Mark, Dec 17: "Add some of the
  pink"). Screen-level labels on the profile stay deep green.
- The default / main choice in a set of tiles is solid lime ("Coming up"
  on the + menu). A switched-on star is lime with a green outline (was
  gold). Search boxes use the sign-in field shape (13px corners).
- The night card's reactions, comments and bottom bar are dressed per
  look (`components/CardSocial.js`, one entry per look; a new look adds
  an entry there). Plain wears the app look.
- Still in the old look (next in line): Send a shortlist / swipe setup,
  the pick-a-time sheet, add-people sheet, list picker, My Lists, the
  desktop side rail. The map's Mine / Friends views, search screen and
  lower filters have the new colours only.

## Adding a new look (the standard, Dec 17)

Darkroom is the first look and the template for every later one (Magazine
is the second, built Dec 17; Contact sheet the third, Dec 21). One look per chat, in a fresh chat, canvas first.
The steps, in order:

1. **Canvas first.** Mock the look on the design canvas
   (https://claude.ai/artifact/Y64X35S3YKuRSYUVsmq3ei, read its live
   `canvas.json` and merge, Mark edits it too) in every state a Darkroom
   night has: coming up, on now, been with photos, been with none (a slim
   card, no envelope), the gallery, a photo with a caption, and the
   profile tile. Mark says yes before any build.
2. **Looks plug in (done Dec 17, with Magazine).** One switch:
   `src/components/nightLooks.js`. A look = one parts file (its header,
   optional cover, add-photos row, gallery, picker picture, profile tiles)
   + one entry there + its name in `LOOKS` / `LOOK_INFO` (`lib/looks.js`).
   The card (`CheckinThreadSheet.js`) and the profile list
   (`ProfileNights.js`) never name a look. Plain is not a look: it stays
   byte-for-byte the old card.
3. **SQL.** `activities_look_check` allows 'darkroom', 'magazine' and 'sheet'. Each new look
   needs a new `sql/YYYY-MM-DD_look-<name>.sql` (drop constraint if
   exists, re-add with the full list). Mark runs it BEFORE the push; the
   app shows "Looks need the database update first" until then.
4. **Code.** Add the name to `LOOKS` in `lib/looks.js`; the picker lives
   in the cog's Look section (host only, no new buttons on the card); the
   whole card shell and header wear the look in every view; the gallery
   arranges itself; captions stay host-written. CSS classes get a short
   prefix per look (`dr-` is Darkroom), fonts self-hosted in
   `public/fonts/<look>/`.
5. **Same rules as Darkroom.** Photos are never altered (display only);
   nothing opens differently; the look follows the night through every
   tense; no em-dashes; phone first at 390px. Pure layout maths gets
   tests in `lib/looks.test.js`.
6. **Its invite and its plan boxes (Dec 24).** A look also brings an
   `Invite` part (drawn at 366 x 512, 5 x 7, for `InviteFrame`; words come
   from `inviteWords`; keep the bottom right corner free of words; no
   Flanit mark) and an entry in `PlanSkins.js` for the reply box, the link
   banner and the guest list. The invite is the host's separate choice:
   never tie it to the album look in code. Mock both on the canvas first.
7. **Not yet built for ANY look** (do once, for all looks): the guest
   (no-account) album page and the friend-profile feed.

## How Flanit works: the night (Mark, Dec 16, plain words)

- **One thing: a night.** A check-in, a plan, an event and an album are the
  same night at different points in time. The clock decides the tense:
  coming up → now (at its start time) → been (at 4am the next morning). A
  check-in starts at "now". Nobody ends a night by hand.
- **The live map is a choice, not a tense.** With "Show on map" on, a
  coming-up night goes on the live map when it starts; off, it never does.
  After it's been, the same switch puts it on the memory map (or not).
- **Every night can collect photos, in every tense** (before the day, during,
  after). "Add photos" on the card is the only way in; the first photo is
  what makes it an album. The photo-collection link for people not on
  Flanit lives in the night's settings, the same in every tense.
- **One people list per night** (the faces on the card, "View / add"). Its
  meaning follows the tense: coming up = the guest list (invited, "I'm in",
  can't make it), now = who's there, been = who was there. The same people
  are the album's members (see and add photos).
- **People not on Flanit** join the same list through a link, by name (add
  photos today; RSVP once the guest list exists), shown by name next to the
  link, never as members, and never notified by the app.
- **Guest list today: members only.** A coming-up night's people screen
  lists invited friends as "Invited" until they accept ("I'm in"), then
  "Added ✓"; "Can't make it" declines. **Not built yet:** people NOT on
  Flanit on that list (the "guest package": a public invite page, RSVP by
  name onto the same list, a cover photo, shipped together).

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

### Dec 24, 2026 · Every look gets an invite; plan boxes wear the look

Brief: `docs/briefs/2026-12-22_every-look-gets-an-invite.md` (now has a
"Built Dec 24" section). Mark approved the canvas mock-ups and said build.
No SQL: `activity_invites` already had `kind` and `bg_path`.

- **Four invites the app draws:** Plain, Darkroom, Magazine, Contact
  sheet. Each works with no photo and with the host's own photo behind it.
  Drawn live from the plan's name, place, date and host, so editing the
  plan updates the invite. Photos are never altered (black and white is a
  display filter).
- **Invite shape is now 5 x 7** (Mark: "a standard invite size"), not 4:5.
  The fit screen, the saved picture (1080 x 1512) and the thumbnails
  follow. Designs uploaded while it was 4:5 show whole at their own shape.
- **Picking one:** the card's cog → "Invite design" now shows the four
  designs plus "Your own", then "Your photo behind it" (Add / Change /
  Remove) and "No invite". It never changes the album's look.
- **People without the app** see the drawn invite on the invite page
  (`api/invite-image` answers `&meta=1` and `&bg=1` with the same link
  key). A drawn invite has no link-preview picture yet.
- **Reply box, link banner, guest list** on a Darkroom, Magazine or
  Contact sheet card now wear that look (`PlanSkins.js`). The banner is
  pink on Darkroom and red on the other two (Mark agreed). Plain is
  unchanged: its card and guest list were rendered before and after and
  came out identical.
- Contact sheet's invite drops its red pen line only on a Contact sheet
  card. Plain's date sticker sits a little lower than the mock-up so the
  card's close button doesn't cover it.
- `fetchInvite` now returns `{ kind, drawn, shown, url, bgUrl, ... }`;
  `ReplyChip` moved to `PlanSkins.js`.
- Checked by rendering the real card against a pretend database and
  screenshotting it. NOT yet seen on a real phone.
- Not built: a pencil on each tile, the picker on the set-up form (still
  "your own" only), a link-preview picture for drawn invites.

### Dec 24, 2026 · Mark ran the "Is that you?" SQL

- `sql/2026-12-24_link-reply-same-person.sql` is run (Mark, Dec 24). No SQL
  is waiting.

### Dec 24, 2026 · "Is that you?", and when the photo link banner shows

- **SQL: `sql/2026-12-24_link-reply-same-person.sql`.** NOT run yet; until
  then replies work as before (a second browser counts twice).
- A new browser that types a name already on the list is asked "is that
  you?". Yes moves the earlier reply (no double count); no asks for a last
  initial. Exact name match, ignoring capitals and spaces. Members' replies
  can't be taken over. Anyone with the link could say yes: accepted, the
  host gets a push on every reply.
- The card's photo link banner no longer shows while a plan is coming up
  with RSVPs on: that link is the invite and lives in the guest list. A
  photos-only plan still shows it, saying guests add photos once it starts.
- Open question for Mark: a street address box on normal plans at a home
  (only the "Create an event" form has one today).

### Dec 24, 2026 · Looks tell the card how much room their border needs

- Mark asked whether designs with a banner down the left need their own
  borders in the collect and guest list areas. On Darkroom the guest list,
  settings and place screens sat 4px from the red strip. Each entry in
  `LOOK_PARTS` (nightLooks.js) can now set `boxMargin` (reply box, link
  banner) and `screenPad` (guest list, settings, place). A new look with a
  strip or border sets them. Contact sheet's boxes also moved in off its
  red pen line, and the banner no longer runs into Magazine's rule. Colours and fonts of those areas are still
  plain on every look: that's the design chat's card pass.

### Dec 24, 2026 · Send all: a warning over 30, not a block

- Mark: a list of more than 30 couldn't be sent whole. "Allow someone to
  send all, but give them a warning." Over 30 (`SEND_ALL_WARN`) the button
  now asks first ("48 places is a lot to vote on": Send all 48 / Swipe to
  pick). Hard stop only over 500 (`SEND_ALL_MAX`), so the unfiltered map
  can't go out as a vote. `sendAllCheck` in constants.js, +1 test. No SQL.

### Dec 23, 2026 · "Let guests invite others" is asked at set-up

- Mark saw a mock-up and said ok. This REVERSES ruling 12 in the Dec 22
  plan brief ("stays in settings only"). A switch under "Ask for RSVPs" on
  future plans; same setting as the one behind the cog. Starts ON for a
  venue and OFF for a personal place (someone's home), and follows the
  place until the host taps it. Existing plans unchanged. No SQL.

### Dec 23, 2026 · Guests: inviting and the cog appear on "i'm in"

- Mark: a guest who said maybe had no cog and no way to invite, while "Let
  guests invite others" was on. By design both need the guest's own copy
  of the plan, which only "i'm in" makes. The card now says "Say you're in
  and you can invite people too", and the switch says "Once they're in".
- Bug fixed: after "i'm in" they only appeared on reopening the card.
- Darkroom: the reply box and photo link banner no longer slide under the
  red strip. Two em-dashes removed from the settings copy.

### Dec 23, 2026 · Mark ran the stage 5 SQL

- `sql/2026-12-23_plan-link-replies.sql` is run (Mark, Dec 23). The invite
  page and link replies are on. No SQL is waiting.

### Dec 23, 2026 · Replies from people without the app (brief stage 5)

- **SQL: `sql/2026-12-23_plan-link-replies.sql`.** NOT run yet. Until it
  runs every /c/ link opens the photo page as before, and making a
  replies-only link says it needs the database update. Tested twice over
  on a throwaway Postgres (pglite) with every role.
- ONE link per plan, flanit.co/c/<token>: the invite before the start, the
  photo page from the start (`linkPage` in `lib/planLinks.js`, by the
  clock). New `collect_photos` on the link row; replies-only links are
  refused photos by a trigger (add_photo_via_link itself is untouched: its
  live version is in r2_stage1.sql, not collect_links.sql).
- Invite page: `PlanLinkScreen.js` picks the page, `PlanInviteScreen.js`
  draws it (design chat's notes). Reply first, name after, guest sign-in
  as on the photo page, so the same phone can change its reply and its
  photos carry the same name. The host gets a push; guests never do.
  First names only; a personal place shows its suburb, never its address.
  The host and friends invited in the app are sent to the card instead.
  Someone with an account but no invite replies here, and "i'm in" adds
  the plan to their Coming up.
- `api/invite-image.js` hands the private design to the page; api/share.js
  previews say "Mark invited you to ..." before the start.
- Host side: `GuestList.js` replaces the people screen while a plan is
  coming up with RSVPs on. The link lives THERE, not on the card. The
  card's block has the count, "Guest list" and "invite more people". The
  host can remove a link reply. New plans get the link at save, older
  plans on the first look at the guest list; a link that was turned off
  never comes back by itself.
- Known gaps: a guest who later signs up keeps their reply under the guest
  identity (photos move across, the reply doesn't). The card's photo link
  banner still says "photo link" before the plan (design chat: leave it).
  The looks haven't been applied to any of this yet.

### Dec 23, 2026 · Shared map link: full map, real spot pins, bigger taps

- Mark's phone (Chrome on iPhone, signed out): the bottom half of a shared
  Spots map was grey and the pin sat high. The page grew after Leaflet had
  measured it. `FitToPins` in GuestSharedMap.js now watches the map's box
  (ResizeObserver, invalidateSize) and re-frames the pins until the
  person touches the map. Applies to every `/m/` link.
- "Every time I tap the spot in incog, I can't open the spot": could NOT be
  reproduced off an iPhone (touch taps open it in Chrome). Best guess is
  the 18px pin, so every shared-map pin now has a 44px tap area. If it
  still fails on his phone, look for an iOS-only cause next.
- Spots on a shared link use the app's pin (category emoji in a white
  circle) via the new `lib/spotIcon.js`, shared with MapScreen.

### Dec 23, 2026 · Collect photos description (Mark's wording)

- Set-up form, switch on or off, plans and events alike: "A link or QR
  for people not on Flanit. Guests upload images and video to your album."

### Dec 23, 2026 · The invite picture is called "Invite design"

- Mark's wording: "Invite design (optional)" in the set-up form, and the
  same name everywhere the PICTURE is meant (card settings, toasts, image
  labels). Inviting PEOPLE keeps "invite". Use "Invite design" for the
  picture in stages 5 and 6 too.

### Dec 23, 2026 · Mark ran the "Ask for RSVPs" SQL

- `sql/2026-12-22_ask-rsvps.sql` is run (Mark, Dec 23). RSVPs can be
  turned off per plan. No SQL is waiting.

### Dec 22, 2026 · Mark ran the Dec 17 profile lists SQL

- `sql/2026-12-17_profile-lists-and-spots.sql` is run (Mark, Dec 22).
  Don't run it again: its "switch existing lists on" line would make any
  list since set to private visible to friends again.

### Dec 22, 2026 · "Ask for RSVPs" switch

- **SQL: `sql/2026-12-22_ask-rsvps.sql`** (`activities.ask_rsvps`, on the
  plan's ROOT, default true). NOT run yet; until then RSVPs stay on and
  turning them off says it needs the database update.
- Mark: "so RSVP is set to on and no way to turn it off?", then "go for
  the switch" (starting ON). In the set-up form for future plans, and in
  the card's settings (host, while coming up).
- Off = no reply buttons, count or replies on the card, and no "Maybe" in
  Activity. "I'm in" / "Can't" stay in Activity (that's how a friend gets
  the plan into Coming up) and the host keeps "Invite more people".
  Replies already given are kept and return if it's switched back on.

### Dec 22, 2026 · Plan card: "Invite more people"

- Mark: "as the host, I need the ability to invite more people". The
  ability existed (View / add → Add friends) but nothing on a plan pointed
  at it. The card's reply block now has "Invite more people" ("Invite
  people" when nobody is invited yet, with "Nobody invited yet"), shown to
  the host and to guests when the host lets guests invite. It opens the
  existing people screen; the count refreshes on the way back. The block
  now also shows for a host with nobody invited.

### Dec 22, 2026 · Activity: a plan's invite row opens the plan's card

- Mark: "I can't click on the notification and look at the details".
  Tapping the top of an invite row for a FUTURE plan now opens the host's
  card (invite cover, who's going, reply buttons) instead of the host's
  profile; a small › shows it's tappable. Past/now tags still open the
  tagger's profile. `ActivityDrawer.js` only.

### Dec 22, 2026 · Mark ran the RSVPs SQL

- `sql/2026-12-22_rsvps.sql` is run (Mark, Dec 22). "Maybe" works.

### Dec 22, 2026 · RSVPs for people with the app (brief stage 4)

- **SQL: `sql/2026-12-22_rsvps.sql`** (one column, `activity_tags.rsvp`:
  going / maybe / cant). NOT run yet. Until it runs, "I'm in" and "Can't"
  work as before and "Maybe" says "Maybe needs the database update first".
- A reply is read off the invite's tag (`lib/rsvp.js`, tested): going =
  tag accepted (their own shard exists, as accepting always did), can't =
  tag removed, maybe = still pending with rsvp 'maybe'.
- Card, while the plan is coming up: an invited friend gets "Are you in?"
  with i'm in / maybe / can't, then "You're in" (etc) with Change.
  Changing away from "I'm in" removes their own shard of the plan. Everyone
  who can see the plan sees "4 going · 1 maybe · 1 can't" and "See
  replies" (first names, inline, no new pop-up). The host counts as going.
- Activity: the invite row gains "Maybe"; a maybe keeps its row as a
  reminder ("You said maybe"). Wording fix: "Next list" → "Coming up".
- Profile: a maybe sits in your Coming up with a "Maybe" chip (plain
  card; the looks' Coming up tiles don't show the chip yet).
- Went with the brief's suggestions where Mark hadn't ruled: maybe lands
  in Coming up; guests see the count and first names. He can reverse
  either. Not built: an "Ask for RSVPs" switch (replies show on any plan
  with invited friends), the invite on Activity rows, anything for people
  without the app (stage 5), the old "Create an event" form still has no
  Who.

### Dec 22, 2026 · Briefs: a pencil opens the photo editor on an invite template

Design chat. Docs only. Mark, on the template mock-up: nothing showed that
a design could be adjusted, then "What about an edit icon?". Both briefs
now say: tapping a template chooses it; a small pencil in its bottom right
corner opens it large to move and zoom the photo; every look's invite
keeps that corner clear. This only matters at the templates stage
(stage 6); stages 4 and 5 are unaffected.

### Dec 22, 2026 · Mark ran the plan-invites SQL

- `sql/2026-12-22_plan-invites.sql` is run (Mark, Dec 22). Invites work.

### Dec 22, 2026 · Your own invite as the card's cover (brief stage 3)

- **SQL: `sql/2026-12-22_plan-invites.sql`** (table `activity_invites` on
  the plan's ROOT + a storage read rule beside the photos' one). Until
  Mark runs it, saving an invite shows "Invites need the database update
  first" and every card opens as before.
- Mark's calls (Dec 22): pictures live in the same private
  `checkin-photos` storage; anyone who can see the card can see its
  invite (`can_see_activity`); only the owner writes.
- Set-up form: an "Invite (optional)" row under Who on future plans and
  the event form. Pick a picture → "Fit it" (`InviteFit.js`: drag, pinch,
  slider, mouse wheel; inside the form's own layer) → "use this". The
  fitted 1080x1350 JPEG is held until save, then stored
  (`lib/invites.js`, fit maths tested in `invites.test.js`). A failed
  invite never loses the plan.
- Card: the invite is the top of the card, whole, full width, 4:5, and
  scrolls away with the header. Shown in every tense for now. Settings
  (host): Invite row with Add / Change / Remove.
- Not in this stage: RSVPs, the no-app invite page, app-drawn invites
  per look (`kind` other than 'upload', `bg_path`, `fit` are reserved for
  stage 6), the invite on Activity rows and profile tiles.
- Known rough edge: on Darkroom the red binder strip sits over the
  invite's left edge. For the looks chat or a follow-up.

### Dec 22, 2026 · Brief for the album looks chat: every look gets an invite

Design chat. Docs only, no app code. Mark: "each album design gets an
invite". Written up for the album looks chat in
`docs/briefs/2026-12-22_every-look-gets-an-invite.md`: one new `Invite`
part per look (and one for Plain), what it is given, the four sizes it is
drawn at, the states to mock first, who owns which files across the three
chats, and four questions for Mark. The plan brief's templates section
now points to it. The invite and the album look remain two separate
choices.
Later the same day Mark agreed the photo-behind-a-template flow (add one
photo, every template redraws, tap one to place the photo, "use this");
both briefs carry it.

### Dec 22, 2026 · Photo link banner on the card (brief stage 2)

- Mark: "when you add an event in the past and add QR code. I need the
  share link to be there as well on the card, which they can then
  dismiss". Any night with a live Collect photos link (past, now or
  future) shows a lime banner under the card's header: QR, "Copy link",
  "Share", and an X. Closed is remembered per card on this device
  (localStorage `flanit_linkbanner_closed_<activityId>`); the link stays
  in settings. Shown to whoever owns that link and may share it.
- After saving you always land on the CARD now (events used to open
  settings to find the link). The form's Collect photos line now reads
  "You get them as soon as you save." Share text lost its emoji. No SQL.

### Dec 22, 2026 · Set-up form, stage 1 of the plan brief

- Stage 1 of `docs/briefs/2026-12-22_plan-setup-invites-rsvps.md`, all in
  `CheckinForm.js`. ONE fixed order on every tense: When, What, Where,
  Who. When is a row ("Pick a day and time ›", or the answer + "Change")
  that opens a small picker inside the form's own layer (Right now / Pick
  a day, date, time, "set"); the old pill + "change" is gone.
- The day starts BLANK from the + menu's Coming up and Been tiles (and
  Been's + Add); the door only sets the words (`prefill.tense`). Doors
  that know the day (venue card, scheduler, board) still arrive with it.
- Rows under the four follow the day (`dayKind`, derived, never stored):
  none = nothing, now = live map, past = Collect photos, future = live
  map + Collect photos. Button is grey "pick a day and a place" / "pick a
  day first" / "pick a place first" until both exist.
- NOT done on purpose: the Collect photos line still says "You'll find
  them in the card's settings". "You get them as soon as you save" only
  becomes true with stage 2 (the link banner on the card).
- Mark's answers (Dec 22): ONE link for invite + photos; invite shape is
  one tall 4:5. Still open: the stored "event" switch (he asked where it
  happens and whether it can change later), maybe → Coming up, who sees
  replies, cover/template clash.

### Dec 22, 2026 · Brief for the desktop chat: plan set-up, invites and RSVPs

Design chat. No app code changed in this push. Two days of mock-ups with
Mark on how a plan is set up, and on making a future plan work like an
event (an invite as the card's cover, RSVPs for people with and without
the app, the photo link handed over after saving). The whole thing is
written up for the desktop chat in
`docs/briefs/2026-12-22_plan-setup-invites-rsvps.md`: Mark's rulings, each
screen, what doesn't exist yet, a suggested order of work, and the
decisions that are still his. Pictures are on the design canvas, page
"THE PLAN · every state".
Stage 1 of that brief (the form: When first, fixed order, the reveal) is
small enough for the design chat and touches only `CheckinForm.js`; it is
NOT built yet. Everything from the uploaded invite onward needs SQL and
belongs to the desktop chat.

### Dec 21, 2026 · "What?" back on the Right now form

Design chat (Mark: "All cards whether future or past or now, have a what
... Change that on prod"). The optional name field is back at the top of
the Right now form, as on Coming up and Been. I had removed it earlier
today on a misreading. Right now is: What, Where, When, Who, "Add to live
map". The Collect photos switch stays off this form.
Known and NOT fixed: tapping "change" to a date still swaps Who and When
(Right now is Where, When, Who; the other two are Where, Who, When). A
fix is mocked on the canvas page "Changing the date to the past", waiting
on Mark.
Checked with the build, unit tests and a pretend-data run (name typed,
place picked, saved; the name was sent with the visit).

### Dec 21, 2026 · "Right now" form made simpler; Who? is a row that opens a list

Design chat (canvas pages "Right now · simpler" and "Who? · three other
ways"; Mark: "yep build it"). This one changes how the form works, not
just how it looks. All in `CheckinForm.js`, no SQL.

- RIGHT NOW (the + menu's Now, and a place card's check-in): four things
  and a button, in this order: Where, When ("Right now" + change), Who,
  one switch. The switch reads "Add to live map" with Mark's line under it
  always showing: "Friends will be able to see that you are there right
  now." It still starts OFF.
- Gone from Right now only: the optional name ("What?") and the Collect
  photos switch. A name can still be added on the card afterwards, photos
  still go on from the card, and the photo link is still in the card's
  settings. Tapping "change" to a date brings the fuller form back.
  A photo switch left on before flipping back to Right now is ignored
  (`photosOn`), so nothing rides along unseen.
- The grey button on Right now says "pick a place first" until there is a
  place.
- WHO? on every tense (not events, which still have no Who): the pills
  are replaced by one row, "Add friends ›". It opens a list inside the
  form's own layer (no new z-index): search, Top friends first, then
  Everyone, a tick each, lime "add N friends". Chosen people show on the
  row as faces + "Resha, Tori + 1 more" + Change. Ticks apply straight
  away; the button and the X both just close. Same tags and pushes on
  save as before. One extra read: my `top_friends`, for the ordering.
- NOT changed: Coming up and Been keep their fields, order, pre-filled
  date and wording. The other ideas on canvas page "Making a plan · rough
  spots" (blank day, plain-word switches, already-have-a-plan note, new
  push wording, event steps) are designs only, waiting on Mark.
- Checked with the build, unit tests and pretend data at phone size: Now
  empty, place picked, list opened, three friends ticked, switch on, saved
  (the visit and the friend tags were sent, the card opened); Coming up
  with the new Who row. Not checked: more than a handful of friends, the
  list's search, nobody set as a top friend, the place-card check-in door,
  desktop, a real phone.

### Dec 21, 2026 · Contact sheet look v1 (the third look)

- **Contact sheet** (Mark's inspo, his yes on the canvas). Cog → Look now
  has four tiles, two by two: Plain, Darkroom, Magazine, Contact sheet.
  The look's key in the database and code is `sheet`.
- **The card:** pale grey paper with a loose red marker line drawn around
  the whole card. A small typewriter line on top ("SHEET · 20.12.26",
  "SHEET · NOT SHOT YET", or who's there + a boxed ON NOW when live), the
  headline in red marker handwriting with a scribbled underline, the place
  in typewriter, the line under it in black handwriting (yours, else the
  first comment). Coming up, the date is circled in red.
- **Photos:** every photo, three across, tight, shown in black and white
  (a display filter, the files are never touched), each with its frame
  number. Red marks are drawn on top by rule and repeat every nine
  frames, shifted per night: a circle, hatching, an underline, a dashed
  arrow, rays, and dashes / slashes / a zigzag in the gaps. One photo gets
  **the red box**: the one friends reacted to most; nobody reacted = the
  first captioned photo; else frame 5. A caption shows as a red scrawl on
  a paper tag on its photo. Uploads show as a dashed frame "40%
  DEVELOPING". The sheet ends "END OF SHEET · N FRAMES".
- **No photos:** three empty dashed frames (one crossed out), the big
  "+ ADD PHOTOS", and "roll's empty" (or "nobody shot a thing" afterwards).
- **Strip, comments, bar** (`CardSocial.js`, skin `sheet`): reactions are
  small square frames with the count scrawled in red, yours circled;
  comments in black handwriting under typewriter names; square camera and
  input, red send.
- **Profile:** its own tiles (coming up, on now, been with up to three
  photos, been with none).
- One file for the look, `src/components/ContactSheetLook.js`, one entry in
  `nightLooks.js`, cs- classes in `styles.css`, font (Covered By Your
  Grace, free licence) self-hosted in `public/fonts/sheet/`. The card now
  passes a look's gallery `pick` when the look asks for it (`wantsPick`).
  `lib/looks.js`: `sheetPick`, `sheetMarks`, `frameNo`, `sheetEdge`
  (+3 tests). The picker went from three across to two across so four
  looks fit; nothing else changed for Plain, Darkroom or Magazine.
- Left out on purpose: outlines traced around people (the app would have
  to cut people out of photos).
- Mark ran `sql/2026-12-21_look-sheet.sql` before this push.
- Checked by rendering the real card against a pretend database with the
  built styles and real fonts: coming up, on now with and without photos,
  been with 0 / 4 / 22 photos scrolled to the end, host settings, and the
  profile tiles. Not seen on a real phone yet.

### Dec 21, 2026 · Contact sheet look: the database change (SQL only)

- Mark sent an inspo image Dec 17 (a contact sheet gone over with red
  marker), liked the mock, and said good to go Dec 21. Every state is on
  the design canvas, row "Contact sheet · every state"
  (https://claude.ai/artifact/Y64X35S3YKuRSYUVsmq3ei).
- `sql/2026-12-21_look-sheet.sql`: `activities_look_check` now allows
  'darkroom', 'magazine' and 'sheet'. No app change in this push.

### Dec 19, 2026 · App restyle, step 6: the forms behind the +

Design chat (canvas page "Forms"; Mark: "Yes" to build). Look only: fields,
order, wording and what each button does are unchanged.

- `CheckinForm.js` (Coming up / Now / Been, and the same form when it opens
  for editing or "Make it an event"): paper card, big title, ringed close
  circle, sign-in shaped fields with bold labels, friends as outlined pills
  (picked = deep green), Right now / Choose date as the map-style switch,
  toggles deep green with a lime knob when on, lime main button that stays
  grey until a place is chosen.
- `ShareMapSheet.js`: same title, close circle and field; square photo
  tiles; lime "create link"; lime "send" per friend; outlined / lime pair
  for the share buttons.
- `SpotForm.js`: same treatment; "What is it?" choices are outlined pills
  (chosen = deep green); lime "add spot".
- Checked with the build, unit tests and pretend-data screenshots: the form
  in all three tenses, searching for a place, a filled-in plan, Share map's
  first step, Add a spot empty. Not checked: editing an existing visit,
  "Make it an event", Share map after the link is made, Add a spot with a
  place and photo chosen, desktop, a real phone.
- Still to do in this family: Send a shortlist / swipe setup screen (shares
  code with the main swipe setup, so its own round), the pick-a-time sheet,
  add-people sheet, list picker.

### Dec 17, 2026 · App restyle, step 5: Settings, Find friends, a friend's friends list

Design chat (canvas page "Friends lists · Find friends · Settings"; Mark:
"good to go"). Look only, plus two things removed from your own profile.

- Your profile: the "N friends" pill beside Lists is gone (Mark: "not
  needed"). The way into Friends is "See all N friends ›" by Top friends,
  the top-friend faces and the +.
- Your profile: the small number badge after "See all N friends ›" is gone
  too (Mark: "remove it"). It was the count of friend requests waiting.
  Requests still show in Activity and in Friends → Requests. The count is
  still fetched in `ProfileTab` but not shown.
- Settings: paper, big title, the three rows (sessions, Google Maps import,
  hidden venues) in one ringed card, a pink "Your details" heading (new
  words, Mark OK'd), sign-in shaped fields, lime "save", outlined red
  "sign out".
- Find friends: big title, sign-in shaped search, pink "Or share your
  code", lime "copy link", outlined "invite by email".
- A friend's profile → See all friends, and → Photos: paper, big title,
  one ringed card of rows (bold name, @handle under), "Mutual" as an
  outlined pill; photo tiles square.
- Checked with the build, unit tests and pretend-data screenshots of each
  screen. Not checked: search results with real matches, the username
  hints (taken / available), a friend's Photos grid, desktop, a real phone.

### Dec 17, 2026 · Filters: a close X

Design chat (Mark: "Filters menu needs an x"). A 36px white ringed X sits
top right of the Filters sheet, next to "Clear all" when that shows. It
only closes the sheet; the chosen filters stay, same as tapping outside.
Checked with the build, tests and a pretend-data screenshot.

### Dec 17, 2026 · App restyle, step 4: Activity

Design chat. Look only: every row opens and behaves as before.

- `ActivityDrawer.js`: paper page, big "Activity" title, pink "New" /
  "Earlier", rows are white 18px cards with the thin green ring. A new row
  has a small lime dot (`fl-act-new` in `styles.css`); earlier rows sit on
  paper. Accept-style buttons are lime, decline is outlined. "Right now ·
  tap to open" is a lime pill. "Show N more" is an outlined pill.
- Copy: "is today" and "is in." lost the party emoji (no emoji in the app's
  own words); five em-dashes in this file became "·" or a full stop. Push
  notification wording was left alone.
- Old olive / grey / cream throughout the file became ink at 100/75/60% on
  paper, so the rarer row types (tags, session nudges, join requests) and
  the desktop drawer got the colours without being looked at one by one.
- Checked with the build, unit tests and pretend-data screenshots (friend
  requests, reminders, collect photos, check-ins, Show more). Not checked:
  the rarer row types, the live "Right now" pill, desktop, a real phone.

### Dec 17, 2026 · App restyle, step 3: the map, place card, list and filters

Design chat. Look only: nothing about how the map works changed.

- Map (`MapScreen.js`): All / Mine / Friends, search, zoom, list and filter
  buttons and the "N places" pill are white with the thin green ring; the
  chosen one is deep green. Place pins are the emoji on a small off-white
  disc with a green ring. Clusters are a deep green disc with a lime number
  (CSS at the end of `styles.css`). Filter count badge is green with a lime
  number.
- Map as a list: paper background, square photos, bold names, lime star.
- Filters (`MapFilters.js` + the sheet in `MapScreen.js`): pink capital
  headings, outlined pill chips (chosen = deep green), lime "show N places".
- Place card (`MapVenueSheet.js`, `VenueBits.js`): name in League Gothic,
  type in capitals, paper pills for rating / been, paper close circle, lime
  star, white ringed hours box and tags, lime "plan" button.
- Every old olive and grey in those four files became ink at 100/75/60%.
  That reaches the Mine / Friends views, the search screen and the lower
  filters (Open now, cuisine, areas) by colour only; they have not been
  designed properly yet.
- `VenueBits.js` is shared, so the swipe deck card and the public place
  page (/v/) picked up the same hero, pills and hours box.
- Checked with the build, unit tests and pretend-data screenshots at phone
  size (All view, zoomed, a place card, list, filters). Not checked: Mine /
  Friends views, search, the swipe deck, /v/ page, desktop, a real phone.

### Dec 17, 2026 · Night card: reactions strip, camera in the bar, every photo shows

- Mark's brief: with lots of photos the reactions and comments got buried
  at the bottom. Three options on the canvas (page "Night card ·
  reactions + comments",
  https://claude.ai/artifact/K8xxaRyYgF7yQxoDni8W9J); he picked **option
  1, the strip under the title**, for Darkroom, Plain and Magazine.
- **The strip** (card view, right under the header, scrolls away with it):
  one chip per emoji someone has used, with its count (tap = the
  who-reacted list, as "See reactions" did); a **+** that opens the six
  emojis in place (tap one to react or swap, tap yours to remove); and
  **"N comments ›"** on the right, which opens the comments view the card
  already had (at its top). With nothing yet it reads "+ React". The old
  six-emoji row at the bottom of the card is gone.
- **Camera button** next to "Add a comment" (card and comments views) for
  anyone who can add photos. The dashed "More" / "+ MORE" tile in the
  photos is gone; a night with no photos keeps its big "+ ADD PHOTOS".
- **Every photo shows** as you scroll: no "+N more" tile in any look.
  Images load as you get near them (`loading="lazy"`).
- **The two newest comments stay at the end of the photos**, with "See
  more comments (N)" under them (Mark: ok).
- **Dressed per look** (new `src/components/CardSocial.js`): Darkroom =
  small tilted prints with marker counts and a red stamp on yours,
  hand-written comments under typewriter names, pink tape for a comment's
  reactions, dashed camera tile, red send. Magazine = ruled strip, italic
  serif counts, small red capitals, serif comments with thin rules, black
  square send. Plain = the app look (white outlined chips, yours deep
  green, lime send).
- **Fix found on the way:** a Darkroom crayon hatch could land below the
  last print when the last block of the collage was part filled, and sat
  on top of the first comment. `scrapbookLayout` now pulls it back inside
  (+1 test).
- Nothing opens a new pop-up or drawer. Reactions on a photo (in the
  viewer) are unchanged.
- Files: `CheckinThreadSheet.js`, new `CardSocial.js`,
  `DarkroomCollage.js` + `MagazineLook.js` (lazy images only),
  `lib/looks.js` (+ test).
- Checked by running the real built app at phone size against a pretend
  database, all three looks: card top, the six emojis opened, scrolled to
  the end, the comments view, and a night with no photos / reactions /
  comments.

### Dec 17, 2026 · Profile list: a night's tile shows everyone's photos

- Mark (phone, first Magazine night): the card had its cover, but the tile
  on his profile had no photo. Cause: the photos were Resha's. The profile
  list only looked for photos on your own row and the night's root, while
  the card looks across everyone who joined. Now the list collects the
  same two levels under the root (`decorate` in ProfileNights.js;
  `nightOfMap` in `lib/profileNights.js`, +1 test).
- Not a Magazine bug: it fixes Darkroom and Plain tiles too. A Plain night
  whose only photos are a friend's now gets the photo card instead of the
  small row.

### Dec 17, 2026 · End all "Still deciding" sessions

- Mark: "we need a way that we can end all sessions that are still
  deciding". Your profile's Coming up now has "End all N" above the Still
  deciding cards (only sessions YOU started; inline confirm, "End them" /
  "Keep them"). Ending sets `match_sessions.status = 'closed'` (already
  allowed by the table's check, and the dead-link guard treats it as over:
  nobody can join or swipe) and stops any running clock (expires_at → now).
- Still deciding no longer shows closed sessions, and sessions you only
  JOINED drop off once their clock runs out (only the host has anything
  left to decide). Sessions screen says "Ended, nothing picked" for them.
- `api/cron.js` time's-up push skips closed sessions, so ending a batch
  doesn't send you a pile of "Time's up" pushes. No SQL.

### Dec 17, 2026 · Your profile: no "Account / Profile" title

- Mark: "do we need the words account and profile up the top of the
  profile?" No: the tab bar already says Profile. Removed both. The cog
  stays top right, the photo sits just below it ("a bit more space at the
  header"), and the @handle is now the big headline under the photo, like
  the name on a friend's profile (it steps down in size for long handles;
  with no handle the name is the headline). `App.js` ProfileTab only.

### Dec 17, 2026 · Magazine look v1 + looks now plug in

- **Magazine** (Mark's yes on the canvas, option B). Cog → Look now has
  three tiles: Plain, Darkroom, Magazine. A Magazine night: cream paper
  with a thin ink bar on top; the headline big in serif (Instrument Serif),
  the last word italic by itself; under it a ruled line with the place on
  the left and the date on the right ("SUN 20 DEC · 7PM" coming up,
  "SINCE 8:40PM" + a red ON NOW tag when live, "20.12.26" after); the line
  under it in italic (yours, else the first comment, same rule as
  Darkroom).
- **With photos the first photo is the cover:** full width at the top of
  the card with the headline, the line and the place/date on it in white
  (two soft dark fades keep the words readable; the photo file is never
  touched), and a small "Photo · Name" up the right edge. Tap the cover to
  open that photo. Settings / people / place views keep the paper header.
- **Pull quote** straight under the cover: picks itself. The comment with
  the most reactions; a tie goes to the earlier one; nobody reacted = the
  first comment. Never the comment already used as the line under the
  headline, never one over 90 characters. No comments, no quote.
- **Photos** in full colour, straight edges, no borders, in rows that
  repeat: one tall + two, three across, one wide, two across. Captions
  print under their photo in italic. "+N more", uploads ("Going to press
  40%") and "Yours go here. + ADD PHOTOS" as on the canvas.
- **Profile:** Magazine nights get their own tile (coming up, on now,
  been with up to 4 photos, been with none).
- **Looks plug in now** (step 2 of "Adding a new look"): new
  `src/components/nightLooks.js` is the one switch. The card and the
  profile list ask it for the look's parts. Darkroom's pieces moved,
  unchanged, from CheckinThreadSheet.js / ProfileNights.js into
  `src/components/DarkroomParts.js`; Magazine is
  `src/components/MagazineLook.js`. Names for the picker: `LOOK_INFO` in
  `lib/looks.js`.
- Mark ran `sql/2026-12-17_look-magazine.sql` on Dec 17 before this push.
- Before the SQL runs, picking a look the database doesn't know says
  "Looks need the database update first" (`needsLooksSql` now reads the
  look check failing, with a test).
- `lib/looks.js`: `splitHeadline`, `magazineKicker`, `magazineDateline`,
  `pickPullQuote`, `magazineRows` (+8 tests). Font self-hosted in
  `public/fonts/magazine/` with its licence.
- Checked by rendering the real card against a pretend database before
  and after: Plain is byte-for-byte the same, Darkroom is the same except
  the picker (three tiles in a row; Plain's small line now says "the
  usual"). Magazine checked in each tense, with 0 / 3 / 12 photos, host
  settings, and the profile tiles.
- Not done (same as Darkroom, do once for all looks): the Been list, the
  guest (no-account) album page, the friend-profile feed.

### Dec 17, 2026 · App restyle, step 2: Friends screen and the + menu

- Mark saw both on the canvas (today next to new) and said "Build it as
  is" / "Both things".
- **Friends screen** (Profile → friends; both tabs): off-white page,
  chunky "With friends" title, deep green Friends / Requests switch, pink
  section names, rank numbers in the tall font, #1 with a green ring (was
  gold), lime star for a top friend (was gold), lime "accept" and outlined
  "decline" (taller, lower-case), dashed outline around "Pending". Search
  box has the sign-in field shape; the round move-up / remove buttons and
  the add-friend button are a little bigger.
- **The + menu**: off-white sheet, green-tinted dimming, "Coming up" solid
  lime (was sage; inside a list the lime moves to Shortlist, same rule as
  before), white outlined tiles, pink group names, bigger close button.
  The hidden "Pick together / Send a shortlist" sub-view got the same look.
- Nothing works differently; same rows, tiles, places and words.
- Files: `App.js` (FriendsScreen only), `components/WhenSheet.js`.
- Checked by running the real built app at phone size against a pretend
  database (both Friends tabs; the + on Profile and on Map). Build and
  unit tests pass.

### Dec 17, 2026 · Magazine look: the database change (SQL only)

- Mark said yes to Magazine on the design canvas (row "Magazine v1 · every
  state", https://claude.ai/artifact/Y64X35S3YKuRSYUVsmq3ei). His picks:
  option B (the first photo is the cover, headline on top of it); the pull
  quote sits straight under the cover and picks itself (the comment friends
  reacted to most); the last word of the headline goes italic.
- `sql/2026-12-17_look-magazine.sql`: `activities_look_check` now allows
  'darkroom' and 'magazine'. No app change in this push.

### Dec 17, 2026 · App restyle, step 1: Profile, tab bar and the +

- Mark: "i want you in charge of the look and feel of the app and i want
  it to feel more like our home pages". Kit captured from the homepage,
  the profile mocked today next to new (plus four variations); Mark picked
  the first new look. See "Design direction" for the links and the
  settled decisions.
- Your profile and a friend's profile now wear the homepage look: off-white
  page, deep green words, chunky "Profile" / name title, the profile photo
  as a tilted square print (lime camera badge on yours), Lists / friends as
  outlined pills, #1 top friend = green ring + small lime "1" (was gold),
  visit names in the tall font, square photo corners, month names in pink
  capitals, lime "on now" / "You're invited" pills, "you're #2" in the
  homepage's hand-writing. A friend's Add friend / Accept / Invite buttons
  are the homepage's lime button (lower-case words).
- Nothing works differently: same sections, same buttons, same places,
  same pop-ups. Darkroom cards are untouched.
- One wording change: "Still deciding 🤔" lost the emoji.
- Tab bar (phone): off-white, the tab you're on is deep green with its
  icon filled, unread count is a green pill with a lime number. The + is
  lime with a green plus (green with a cross when open).
- Files: `App.js` (ProfileTab face, ProfileLookupScreen hero / buttons /
  counts), `ProfileNights.js` (Plain cards, labels), `TopFriends.js`,
  `ProfileExtras.js`, `Chrome.js`, `styles.css` (`fl-*` font classes),
  `public/index.html` (League Spartan up to weight 900, Patrick Hand).
- Checked by running the real built app at phone size against a pretend
  database (own profile, a friend's profile, scrolled). Build and the 46
  unit tests pass.

### Dec 17, 2026 · Night card: the header scrolls away with the photos

- Mark (phone screenshot, Darkroom album): "when I scroll nothing at the top
  moves, it would be a little frustrating when there are lots of images".
  The card's header (title, place, people, cog) was pinned and only the
  photos + comments scrolled underneath. Now, in the CARD view, the header
  sits inside the one scroller (`renderHeader()` in CheckinThreadSheet.js)
  and scrolls away; the Close ✕ floats top-right so it's always there; the
  comment box stays pinned at the bottom. Tool views (settings, people,
  place) and the comments chat keep the header pinned. Plain and Darkroom
  alike.

### Dec 17, 2026 · Notes: how to add a new look

- New "Adding a new look" section: Darkroom is the template; one look per
  fresh chat, canvas first, make looks pluggable when look #2 arrives, a
  small SQL per look (the look check constraint), and the shared rules.

### Dec 17, 2026 · Your top friends and your friends are ONE list

- Mark: "clicking on top friends opens one list and clicking on the see all
  friends opens a second. Why are these not the same list". The Top friends
  editor sheet (TopFriends.js, Oct 11) is gone. Every tap on the profile
  shelf (a face, the +, See all) and the "N friends" button opens the
  Friends screen. Its Friends tab now starts with TOP FRIENDS (in order,
  move up, remove; "Friends can see this"), then ALL FRIENDS with a star on
  each row to add/remove (up to 4; a 5th gets "Remove one to swap").
  Pure maths in `lib/topFriends.js` (+2 tests). Saves to
  profiles.top_friends as before (no SQL).

### Dec 17, 2026 · Friend profile: top friends + friends in ONE section

- Mark: the two sections "should be combined". `TheirFriends` is now one
  header ("Resha's top friends", or "Resha's friends" when none picked,
  with "See all N friends ›" like your own profile's shelf) and one
  sideways row: top friends first, a hairline, then everyone else.

### Dec 17, 2026 · Friend profile: friends always show

- Mark: "regardless of whether someone has added top friends, their friend
  list should show". `TheirTopFriends` → `TheirFriends`
  (`components/ProfileExtras.js`): Top friends shelf on top when set, then
  always a sideways row of their friends ("Friends · N", you first, then
  mutuals, top-4 people skipped, +N bubble) with See all. Uses the
  friends_of() list ProfileLookupScreen already loads. Friends-only, as
  before (non-friends still see the locked card).

### Dec 17, 2026 · Spots as a shareable map

- Mark: "Spots should also be a shareable list". `liveKindFor("spots")` =
  "spots" (`lib/shareMap.js`, +1 test): your OWN spots share LIVE (one
  link, follows new spots). Inside My Lists → Spots the + / Share map now
  knows the list; the "Which list?" picker offers Spots when you have any.
  The share sheet says "spots" and skips venue thumbnails.
- `/m/<token>` for a Spots map: a guest sees red square pins + a list, each
  spot opening a sheet (title, place, details, "How to get there", sign-up
  button). A member lands on their map with the friends Spots lens narrowed
  to the sharer ("Mark's spots ✕"); spots follow the normal spots privacy,
  so a non-friend member may see none.
- Needs the Dec 17 SQL (the 'spots' kind + `get_shared_map` spots).

### Dec 17, 2026 · My Lists: Saved privacy, new lists visible

- Saved's detail page gets the ⋯ menu other lists have: "Make private" /
  "Let friends see this list" (writes `profiles.saved_public`; before the
  Dec 17 SQL runs it says "This needs the database update first"). The
  index row says "· friends can see" or "· private".
- New lists are created with `is_public: true` (visible to friends by
  default, Mark Dec 17). Existing lists get switched on by the SQL.

### Dec 17, 2026 · A friend's profile: Top friends, lists, the nights list

- `ProfileLookupScreen` (friends): the live banner, Events grid, Also been
  and the bottom Friends rail are replaced by, in order: their Top friends
  (`TheirTopFriends`, read-only, #1 gold ring, "you're #N" in hand when
  you're in their four, See all → their full friends list), their lists
  (`TheirLists`: Spots, Saved, then each list they let friends see; empty
  lists hidden; swipe sideways), then `ProfileNights` for them (Coming up =
  only nights you're invited to or that are on the map for friends).
  Counts row (Events / Photos / Places) kept.
- Tap one of their lists → your map with that list as a lens ("from Resha"
  + Save, the same lens a shared map uses; missing venues fetched first).
  Tap Spots → your map, friends Spots lens narrowed to them, with a
  "Resha's spots · N ✕" chip (`MapScreen` `spotOwner` prop).
- Profile query now reads `top_friends`. Lists come from
  `get_profile_lists` / `get_profile_list_venues`: until
  `sql/2026-12-17_profile-lists-and-spots.sql` runs, the lists row stays
  hidden (everything else works).
- New `src/components/ProfileExtras.js`.

### Dec 17, 2026 · Profile: Coming up, then everything you've done (your profile)

- Your profile no longer has the Now / Next / Been tabs. New
  `src/components/ProfileNights.js`: Coming up on top (your plans + nights
  you've accepted, plus still-deciding / decided sessions, as before), then
  every night you've done, newest first, 20 at a time as you scroll
  (IntersectionObserver, "Load more" fallback), month names as the only
  markers. A night that's on now is first, stamped ON NOW, no month above
  it. Darkroom nights show as the cream card with a mini collage of up to
  4 prints; Plain nights with photos or a title get a card with 3 photos;
  quiet check-ins are a small row. Tapping opens the same check-in card.
  Legs fold into their night; a night you joined or were tagged onto shows
  once.
- Lists + friends are two small buttons under your name ("Lists · N saved",
  "N friends"); the big My Lists card is gone. Top friends unchanged.
- `src/lib/profileNights.js` (+7 tests): month labels, month markers,
  merging/de-duping nights, card kind, a friend's Coming up rule.
- `NightsTimeline.js` is no longer used (kept for now). The BeenScreen
  "See all" door went with it (the list is endless now).

### Dec 17, 2026 · Profile redesign: the database change (SQL only)

- Mark's profile decisions (Dec 17, design canvas, "Profile" row): one
  scrolling page, no Now/Next/Been tabs. Coming up on top; then everything
  they've done, newest first, endless scroll, month labels, no "Been"
  label; a night that's on right now is simply first in that list. Own
  profile: Lists + friends as small buttons up top, Top friends kept. A
  friend's profile: their Top friends ("you're #2") and their lists.
  Lists are visible to friends BY DEFAULT (Mark: "we don't have any users,
  so we just switch them"), incl. Saved; Spots too; Spots become a
  shareable map. A friend's Coming up shows only nights you're invited to
  or that are on the public map.
- `sql/2026-12-17_profile-lists-and-spots.sql`: `venue_lists.is_public`
  default true + all switched on; `profiles.saved_public` (default true);
  `flanit_is_my_friend()` (only ever about the caller); 
  `get_profile_lists(user)` and `get_profile_list_venues(user, kind,
  list_id)` (friend-checked, privacy-checked); `shared_maps` kind 'spots'
  and `get_shared_map` returning `spots`.

### Dec 17, 2026 · Darkroom: envelope retired

- Mark: "That 3rd version of darkroom I don't like (past night that has no
  photos yet). Make it just a slim version of when photos are added." A
  Darkroom night with no photos is now the same cream card with the strip,
  date tape / stamp, headline, place line, line under it and + ADD PHOTOS,
  just without the collage. Removed: the kraft envelope face, flap, PHOTO
  LAB / PRINTS 0, the dashed "develop the roll" box, `darkroomFace()` and
  its test, `.dr-envelope` / `.dr-flap`.

### Dec 17, 2026 · Darkroom: softer light leaks

- Mark: "lens flare is too strong". Leaks now on ~45% of prints (was 60%),
  smaller (60-95% of the photo, was 85-135%) and about half the strength
  (opacity 0.28-0.45, was 0.68-0.98). `printDecor` in `lib/looks.js`.

### Dec 17, 2026 · Darkroom gallery: the scrapbook collage, photo-real prints

- Mark picked option 6 ("scrapbook") from the 7 gallery options on the
  canvas, plus his reference image (a darkroom scrapbook: B&W prints with
  pink/yellow light leaks, scrawled handwriting, crayon, a red binder strip
  reading "Open in Dark Room Only").
- New `src/components/DarkroomCollage.js` replaces the 3-column grid on
  Darkroom nights only (Plain is byte-for-byte the old grid). Prints are
  bigger, packed edge to edge in mixed sizes (three repeating collage
  blocks, alternately mirrored), slightly crooked, overlapping a little.
  Same night = same collage every time (seeded by the night's root id).
  The "+N more" pile, uploads in progress ("DEVELOPING 40%") and the
  add tile ("yours go here") take collage slots too.
- Photo-real treatment, DISPLAY ONLY (files untouched; the full-screen
  viewer shows the original in colour): black and white with contrast,
  a pink or violet light leak on ~60% of prints, film grain + soft
  vignette, off-white borders, coloured tape on ~1 in 3, crayon hatching
  peeking out from behind. Per-photo touches are seeded by the photo id.
- Captions are scrawled ACROSS the photo, not on the border: top, up the
  side (vertical), across the middle at an angle, or low in a corner; red
  marker or black pen. Corner captions stay on the photo so the next print
  can't cover them.
- Binder strip: 16px, punched holes, "OPEN IN DARK ROOM ONLY" up it.
- `lib/looks.js`: `seededRandom`, `scrapbookLayout`, `printDecor` (+5 tests,
  incl. "every print's centre stays tappable" for 1 to 30 photos).
- Checked by rendering the real card with real photos (the homepage's own
  images, screenshot only, nothing added to the app).

### Dec 17, 2026 · SQL ran: night looks are live

- Mark ran `sql/2026-12-16_night-looks.sql` (Dec 17 morning). The look,
  the line under it and photo captions now save. No code change.

### Dec 16, 2026 · Notes: design direction (app → homepage look)

- New "Design direction" section: Mark wants the app to look like the
  homepage. Rules for design chats (kit first, journeys, keep how things
  work, canvas first, small steps). Docs only.

### Dec 16, 2026 · Darkroom: show the pick at once + clearer "needs SQL" message

- Mark: "When I select it the album doesn't apply." Two causes, both
  handled: (1) the settings view used to stay all-white, so picking
  Darkroom changed nothing visible until Back. Now the card's shell +
  header wear the look in EVERY view (settings / people / place bodies sit
  on a white panel), so the pick shows instantly, and headline / line edits
  show live in the header. (2) If `sql/2026-12-16_night-looks.sql` hasn't
  run, the toast now says "Looks need the database update first" (and the
  same for captions) instead of "Couldn't change the look".
  `needsLooksSql()` in `lib/looks.js`, with a regression test.

### Dec 16, 2026 · Darkroom look v1: card, Look settings, captions

- **Where it shows:** inside the check-in card only (card + comments
  views). Nothing opens differently: same Activity row, same pop-up card,
  same geometry (receipt card centred, album card tall). Settings, people
  and place views stay plain: they're tools.
- **Darkroom card:** red binder strip on cream paper; headline in marker
  (it IS the title: the owner taps it to edit, as before); place line in
  mono (tappable to the venue, as before); the line under it in hand (the
  host's tagline, else the first comment, the Aug 21 cover-line rule).
  By tense: now = "RESHA + 2 ARE AT" + red ON NOW stamp + "SINCE 8:40PM";
  coming up = pink date tape ("SUN 20 DEC · 7PM"); past with photos =
  date tape and photos as white-bordered prints, slightly crooked, with
  the caption in marker; past with NO photos = the photo-lab envelope
  (kraft, flap, PRINTS 0 circled, "develop the roll any time" next to
  + ADD PHOTOS). Photos are shown untouched (full colour).
- **Cog → Look (host only = root owner, every tense):** Plain / Darkroom
  tiles; picking one re-skins at once (toast "Darkroom on" / "Back to
  plain"; snaps back on failure). With Darkroom on: Headline (= the title)
  and Line under it (optional). Guests' cog is unchanged: only what the
  host unlocked, never the Look.
- **Captions:** in the photo viewer, the host gets "+ caption" (or taps the
  caption to edit); everyone sees it above the author line. Writes go
  through `set_photo_caption` (host check in the database). The editor
  sits at the top so the keyboard can't cover it; Escape cancels.
- **Safe before the SQL:** the look is read in a separate, error-tolerant
  query, so cards open Plain until the columns exist. Photos already load
  with `select("*")`, so captions appear the moment the column does.
- **Fonts:** Permanent Marker, Caveat (700), Space Mono (400/700),
  self-hosted in `public/fonts/darkroom/` with their licences, declared
  in `public/index.html`; only downloaded when a Darkroom card is shown.
- Code: `src/lib/looks.js` (+ 7 tests in `looks.test.js`),
  `CheckinThreadSheet.js` (nightLook state, setLook / saveTagline /
  saveHeadline / saveCaption, the Darkroom header/shell/prints, the Look
  section), `MediaViewer.js` (canCaption / onSaveCaption), `styles.css`
  (`dr-*` classes only).
- Checked by rendering the real card against a pretend database (Plain
  unchanged; Darkroom in each tense; host vs guest settings; viewer
  captions host vs guest).

### Dec 16, 2026 · Night looks: the database change (SQL only, no app change yet)

- New file `sql/2026-12-16_night-looks.sql`: `activities.look` (NULL =
  Plain, `'darkroom'`), `activities.tagline` (the line under the headline,
  max 120), `activity_photos.caption` (max 60) and `set_photo_caption()`
  (host only: owner of the night's root, whoever uploaded the photo).
- Decisions behind it (Mark, Dec 16, on the design canvas
  https://claude.ai/artifact/Y64X35S3YKuRSYUVsmq3ei): the look is picked by
  the HOST, behind the cog, in every tense; nothing opens differently (same
  check-in card, same Activity row); Add photos / comments / reactions stay
  for everyone; guests' cog only shows what the host unlocked, never the
  look; the create form doesn't change.

### Dec 16, 2026 · "With friends" tab removed
- Mark: with Pick together hidden and Shortlist on the +, the tab was just
  a door the + already opens. Bottom bar is now Map · Activity · Profile
  (and the same on the desktop side rail). The app opens on Map.
- The shortlist steps (filters → swipe → share → board) still run on the
  internal "matches" tab, opened from the + or a list (`enterShortlistFlow`
  in App.js). Every exit that used to land on the old start screen now
  goes back to the tab you came from. The filter page's heading says "Send
  a shortlist". Guests finishing a session land on the map.
- In-progress shortlists: Profile's Next list, notifications, and Profile
  → Your sessions, as before.

### Dec 15, 2026 · The + menu as grouped tiles
- Mark: the + menu had grown to 7 rows on the map. He picked "grouped
  tiles" (option 2 of 3 mocked): A NIGHT OUT = Coming up · Now · Been (one
  night, three tenses; "Now" and "Been" are the short labels he accepted),
  WITH FRIENDS = Shortlist "they vote" · Share map "they browse", then the
  tab's extras as tiles (Map it out on the map, People on Profile). Still
  one tap to any action; about half the old height.
- "With friends" shows what both would use on the right: the open list
  ("☕ Coffee") or "N on screen" on the map. Coming up keeps the sage tint;
  inside a list the tint moves to Shortlist (the Oct 15 rule). The first
  label shares the close button's line.
- Checked visually: rendered the sheet alone at phone size in headless
  Chrome (map, list and profile cases) before pushing.

### Dec 14, 2026 · Shared map landing, v2 (guests)
- Mark: tapping a place opened a new page (should be a pop-up), the half
  map / half list felt like a hybrid, and the Leaflet badge showed.
- Now laid out like the member map: full-screen map, from-chip on top, a
  "List" button that flips to the list and back. Tapping a pin or a row
  opens the place as a card OVER the map (the same card a shared /v/ link
  shows: `PublicVenueCard`, split out of `PublicVenuePage.js`, which looks
  exactly as before). ✕, the backdrop or the phone's Back closes it; Save
  goes to sign-up. Bottom bar: "Sign up to save or pick one".
- Leaflet badge removed on BOTH maps (`components/MapCredit.js`); the
  OpenStreetMap + CARTO credit their terms require stays, small and faint
  (`styles.css`).

### Dec 14, 2026 · Share map (`sql/2026-12-14_shared-maps.sql` run by Mark the same day)
- Mark's design (mocked + agreed over the day): a "Share map" option on the
  + under "Send a shortlist", on every tab. Same places, two intentions:
  a shortlist = friends vote; a shared map = friends browse.
- What it shares (rules + tests in `src/lib/shareMap.js`): inside a list →
  that list; on the map → what's on screen (with the list on the map, if
  any); anywhere else → a "Which list?" picker (Saved + your lists). A
  whole custom list or Saved is LIVE (link follows the list); a narrowed
  view is a SNAPSHOT (capped at 30). When a list on the map is narrowed,
  the panel offers both ("Just these N" / "The whole list"). Been and
  Haven't been share as snapshots. Personal places are never included.
- The panel (`ShareMapSheet.js`): name (snapshots), thumbnails, then
  "Create link" (the link only exists after that tap; also avoids iOS
  copy/share problems), then Send to Flanit friends (push + Activity item,
  kind `map_shared`) and copy / share / QR. A live list keeps one link.
- Opening `flanit.co/m/<token>`: members land on their Map tab with the
  places as a lens (chip "name · from Mark · N", ✕ clears, Save copies it
  into their lists), with the normal + (shortlist, event, share onwards).
  People not signed in or on a guest session get `GuestSharedMap.js`: the
  places on a map + list, tap → the public place card, "Sign up" bar; after
  signing up they land on the full map (token kept 2 hours). This is the
  anon gate's third door, by Mark's call. WhatsApp/iMessage previews via
  `api/share.js` (type `map`) + the `/m/:token` rewrite in vercel.json.
- Not built yet: a place to see your shared maps and switch a link off
  (the database already supports switching off: `revoked`).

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
