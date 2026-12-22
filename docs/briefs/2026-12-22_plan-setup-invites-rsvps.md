# Brief: plan set-up, invites and RSVPs

Written Dec 22, 2026 by the design chat, for the desktop chat that builds
it. Mark has seen every screen described here as a mock-up and reacted to
each one. Nothing in this brief is built unless the "Already live" section
says so.

The pictures live on Mark's design canvas ("Flanit restyle · today next to
new", https://claude.ai/artifact/K8xxaRyYgF7yQxoDni8W9J), page
"THE PLAN · every state". The canvas is private to Mark. Where this brief
and an older canvas page disagree, this brief is the later one.

## 1. What Mark wants, in one paragraph

A plan in the future should work like a Facebook event: it has an invite
people recognise, everyone invited can reply (whether or not they have the
app), and it collects the photos afterwards. Setting one up should feel
like the same short form as "I'm here now" or "I went there", with the
future simply having a couple more rows. After saving, the host should be
handed what they need (the link) instead of having to find it in settings.

## 2. Already live (do not rebuild)

All in `src/components/CheckinForm.js`, pushed Dec 21:

- "Who?" is one row that opens a friends list inside the form's own layer
  (search, Top friends first, a tick each). Used on every tense. Events
  (`isEvent`) still have no Who.
- The Right now form is: What, Where, When, Who, one switch ("Add to live
  map"). No Collect photos switch on Right now (`photosOn` guards a switch
  left on before flipping back).
- The link for Collect photos is minted at save for any plan with the
  switch on (`checkin_collect_links`, opened at `flanit.co/c/<token>`,
  `CollectScreen.js`).

Known rough edge that is live: Right now is ordered What, Where, When,
Who; Coming up and Been are still What, Where, Who, When. Tapping "change"
on Right now and picking a date makes Who and When swap. Stage 1 below
fixes it.

## 3. Mark's rulings from this round

Quoted where the wording matters.

1. Every card has a name. "All cards whether future or past or now, have
   a what." The name field is never removed or moved into a later step.
2. The day comes first. "In all 3 states ... the date is the most
   important part. So it should maybe be the first thing we get."
3. One screen, not steps. He chose the one-screen version ("B") over a
   stepped one. The future gets one extra row, "Invite and RSVPs".
4. No pills for When or Who. Both are rows that open something.
5. The day starts blank on Coming up and Been. Right now stays "Right
   now".
6. The invite and the album template are two separate things. "You add
   your own invite design, then you cannot use another template for the
   album" was his objection to merging them. Never one shared choice.
7. The invite is the cover of the card, for the host and for guests, and
   it takes over the top of the card.
8. The cover never shrinks or gets cropped into a band. "People are going
   to upload an image for an invite, think Canva."
9. With no photos yet, the card is: cover, people, replies, then one "add
   photos" button.
10. The photo link is shown on the card after saving and "needs to be
    able to be dismissed from the card".
11. After "make the plan" you land on the card, never on settings.
12. "Let guests invite others" stays in settings only. It is not asked
    during set-up.
13. Invite templates are wanted as well as uploads, and a template should
    be able to take an uploaded picture as its background (new, Dec 22,
    not yet mocked).

## 4. The design

### 4.1 Set-up form (one form, three tenses)

Always visible, always in this order: **When, What, Where, Who.**
What appears underneath depends on the day:

| Day | Rows that appear | Button |
|---|---|---|
| none yet | nothing | grey, "pick a day and a place" |
| Right now | Add to live map | "i'm here" (grey "pick a place first" until a place) |
| past | Collect photos | "add it" |
| future | Invite and RSVPs (row), Show on live map when it starts, Collect photos | "make the plan" |

- When is a row: empty reads "Pick a day and time ›"; filled reads e.g.
  "Sat, 26 Dec · 7:00 pm" with "Change". It opens the date and time
  picker. Changing the day only adds or removes rows at the bottom; the
  top four never move.
- The + menu's Coming up / Now / Been tiles open this same form with the
  day pre-set (Now) or blank (the other two).
- Under Collect photos the line "You'll find them in the card's settings"
  becomes "You get them as soon as you save."

### 4.2 "Invite and RSVPs" (future only)

A row under Who, optional. Empty: "Add an invite, ask for RSVPs ›".
Filled: thumbnail + e.g. "Poster · RSVPs on" + "Change". It opens a list
in the form's own layer (same pattern as the Who list) holding:

- **Pick an invite**: a grid of invite templates plus a "Your own" tile.
- **Ask for RSVPs**: one switch.

**Your own**: opens the phone's photo library, then a "fit it" screen
(drag to move, pinch to zoom, within the invite shape), then "use this".
Pictures only. An uploaded invite is shown as it is; the app writes
nothing on top of it.

**Templates**: the app draws the name, day and place in a designed
layout. Mock-ups used three placeholders (Poster, Midnight, Editorial).
They need their own names, never "Darkroom" or "Magazine", so nobody
thinks choosing an invite sets the album template.

**Update, later on Dec 22: templates are one per album look.** Mark:
"each album design gets an invite". The app-drawn invites are now the
album looks' own invites (plus one for Plain), built by the album looks
chat as an `Invite` part per look. See
`docs/briefs/2026-12-22_every-look-gets-an-invite.md`. The invite and
the album look are still two separate choices (ruling 6). Until those
parts exist, the picker can ship with "Your own" only.

**Template with your own background (ruling 13)**: a template's
background can be a colour or an uploaded picture, with the template's
lettering on top. Suggested shape: each template tile has an "add a
photo" control; the same "fit it" screen is reused. Mocked and agreed with Mark, Dec 22 ("I feel that this is good", with
the order below as his correction). The flow:

1. Under the template grid is one "Background" row: "Put your own photo
   behind it ›". Tapping it opens the photo library. No fitting yet.
2. Every template in the grid redraws with that photo, so they can be
   compared. Changing the photo updates them all.
3. Tapping a template chooses it (it gets the tick). Nothing else
   happens, so a host who likes how the photo sits just taps "done".
4. Each template that has the photo shows a small round pencil in its
   bottom right corner (Mark: "What about an edit icon?", in place of an
   "Adjust" label). The pencil opens that template large: drag to move
   the photo, pinch to zoom, the words stay where the design puts them.
   Then "use this", which also chooses it.
5. Once there is a photo, a line under the title says: "Your photo is in
   every design. Tap the pencil to move and zoom it." With no photo there
   is no pencil and no line.

So the photo belongs to the invite, not to one template, and the
placement belongs to the chosen template. The "Your own" tile reads
"Upload a finished invite". The "Add the details on top" switch from the
earlier upload mock is dropped.

### 4.3 The card

- **Cover**: when a plan has an invite, the invite is the top of the card
  at full width and full height of the invite shape. It scrolls away with
  the header as you go down to the photos and is whole again when you
  scroll back. A plan with no invite has no cover and looks as it does
  today.
- **Host, under the cover**: the tally ("4 going · 1 maybe · 1 can't")
  with "See replies", then "copy invite link" and "share", then the usual
  card. The cog stays host-only.
- **Invited friend with the app, under the cover**: "i'm in", "maybe",
  "can't". After replying: "You're in" (or the other two) with "Change".
- **No photos yet**: one "+ add photos" button below those.
- **Photo link banner** (plans with Collect photos on and no invite): a
  lime banner under the header, "Your photo link is ready", QR, "copy
  link", "share", and an X. It stays until the X is tapped and then stays
  closed for that card. The link remains in settings.

### 4.4 Settings on the card

Same rows as the set-up, same order, so nothing new to learn:

- **Same as the set-up**: When, What, Where, Who, Invite (thumbnail,
  "Change"), RSVPs (tally, opens replies), Show on live map when it
  starts, Collect photos (with the link, "Copy" and "QR" under it when
  on). Rows that don't apply to the tense are absent, as in the form.
- **Only here**: Album template (today's Look), Let guests invite others.

Not checked: how much of What, Where and Who can be changed today once a
card exists. Today's settings change the date and the headline.

### 4.5 People with the app

Most of this exists. Today an invited friend gets a push and an Activity
row (`tag_nudge` in `ActivityDrawer.js`): "Mark invited you to …", the
date, "I'm in" / "Can't make it", and "I'm in" puts it in their Coming up.

New: a third reply ("maybe"), the invite shown on the Activity row and as
the card's cover, replying from the card as well as from Activity,
changing a reply, and the count of who's going.

### 4.6 People without the app

They open the host's link. Today `/c/<token>` is the photo page. The
invite page shows: the invite, who invited them, day and place, a "Your
name" box, "going" / "maybe" / "can't make it", and who is going.

Mark's two-populations law holds exactly: the app never messages these
people. The link the host sends is the only way they hear anything, and
any list of people shows them by name, apart from members.

## 5. What needs building that doesn't exist

In plain terms; the desktop chat owns the schema.

1. **Somewhere to keep an invite per plan**: which template, or the
   uploaded picture and how it was fitted, and for templates an optional
   background picture.
2. **Somewhere to keep replies**: going / maybe / can't, changeable. For
   members this extends what accepting a tag does today. For people
   without the app, a reply is a name plus an answer, tied to the link,
   with a way for the same person to change it later from the same
   device.
3. **Whether RSVPs are on** for a plan.
4. **The invite page for people without the app.**
5. **The cover on the card**, the reply buttons, the tally and the
   replies list.
6. **Remembering that the link banner was closed** on a card.
7. **Invite templates** as real, app-drawn designs.

## 6. Order of work

**Stage 1 · The form (design chat can do this now; no SQL).**
When first, fixed order, the reveal, When as a row, grey button wording,
the new line under Collect photos. All in `CheckinForm.js`. One writer at
a time: this should land before anyone else touches that file.

**Stage 2 · The link banner on the card (probably no SQL).**
For plans with Collect photos on. Needs a decision on how "closed" is
remembered (per device is enough for a first version).

**Stage 3 · Your own invite as the cover (first SQL).**
Upload, fit, store, show as the cover for host and members. No templates
and no RSVPs yet. This is the piece Mark reacted to most strongly, and it
is useful by itself.

**Stage 4 · RSVPs for people with the app.**
"Maybe", reply on the card, change a reply, the tally and replies list.

**Stage 5 · The invite page and replies for people without the app.**

**Stage 6 · Invite templates, then templates with your own background.**

**Stage 7 · Settings re-laid to match the set-up.**

## 7. Decisions still open (Mark's to make)

1. **One link or two.** Suggestion: the invite link and the photo link
   are the same link, so guests reply before and add photos after from
   one place. It shapes stages 3 to 5.
2. **Invite shape.** Suggestion: one tall shape (4:5) with the "fit it"
   step. The alternative is any shape shown whole, which lets a
   story-size design fill the whole card.
3. **Does "maybe" put the plan in the friend's Coming up?** Suggestion:
   yes, marked as a maybe.
4. **"Event" as a stored switch.** Today `is_event` is set when a
   shortlist board's "Make it an event" is used, and events have no Who.
   In this design a plan becomes event-like by having an invite, which
   brushes against that switch. Needs Mark's ruling before stage 3.
5. **Who can see replies.** Host only, or everyone on the plan. The
   mock-ups show guests a count and first names.
6. **The cover and the album template can clash** (a loud invite over a
   Darkroom album). Accepted as the host's choice, or should the app
   nudge?

## 8. House rules that bite here

From `CLAUDE.md`; listed because each one is easy to trip on in this work.

- Tense comes from the clock, never a stored status. The form's rows
  follow the chosen day; nothing new should store "coming up" or "past".
- Two populations: nothing may auto-notify a guest without the app.
- Fixed overlays portal to `document.body`; sheets get max-height,
  overflow-y-auto and overscroll-contain. The Who list and the Invite
  list sit inside CheckinForm's existing layer (z 4000) and add no new
  z-index rung.
- No em-dashes in user-facing copy. No emoji in the app's own words
  (the tag push still says "You're on the check-in 🎉"). "night" is being
  phased out of user-facing copy.
- No logos or wordmarks on forms, modals or sign-in surfaces, which
  includes the invite page's reply form.
- Looks are per-card skins; the invite cover sits above them and must
  work over Plain, Darkroom, Magazine and Contact sheet.
- SQL goes in `sql/`, dated, safe to run twice, and Mark runs it by hand.
