# Brief: every album look gets an invite

Written Dec 22, 2026 by the design chat, for the chat that builds album
looks (Darkroom, Magazine, Contact sheet). Mark asked for this directly:
"each album design gets an invite".

Read this beside the plan brief,
`docs/briefs/2026-12-22_plan-setup-invites-rsvps.md`. That one covers
where an invite is chosen, stored and shown. This one covers only the
invite designs themselves. Nothing here is built.

Pictures: Mark's design canvas "Flanit restyle · today next to new"
(https://claude.ai/artifact/K8xxaRyYgF7yQxoDni8W9J), page
"THE PLAN · every state", rows 6 and 7. The three invite designs drawn
there (called Poster, Midnight, Editorial) are placeholders the design
chat made to explain the idea. They are not the designs to build.

## 1. What an invite is

A future plan can carry an invite. It is what people see before the day:

- the top of the card (its cover), for the host and for invited friends;
- the page someone without the app opens from the host's link;
- small, on the invited friend's Activity row, on the picker tile and in
  the card's settings.

Mark wants each album look to come with its own invite, so a host who
loves Darkroom can send a Darkroom invite and end up with a Darkroom
album, all of a piece.

## 2. Mark's rulings that bind this work

1. **The invite and the album look stay two separate choices.** A host
   can upload their own invite and still pick any look for the album. So
   a look's invite is something the host may choose, never something the
   look forces. Do not tie them together in code.
2. **One shape: 5 x 7, the standard invite size** (Mark, Dec 24; this said
   4:5 for two days). Every invite fills that shape. Designs uploaded
   while it was 4:5 are shown whole at the shape they were saved.
3. **A cover is never shrunk or cropped into a band.** It is shown whole
   at full card width and scrolls away with the header.
4. **Hosts will also upload finished invites** ("think Canva"). Those are
   shown untouched, with nothing written on top. That path is not part of
   this brief, but a look's invite has to sit comfortably beside it in
   the same picker.
5. **A look's invite can take the host's own photo as its background**
   (Mark's idea, Dec 22). The look decides where the words go and keeps
   them readable over any picture.
6. **How the host uses it** (agreed with Mark on a mock-up, Dec 22): the
   host adds one photo and every look's invite in the picker redraws with
   it. Tapping an invite chooses it. A small round pencil in the bottom
   right corner of each one opens it large, where they drag and pinch to
   place the photo, then "use this". So each look's invite must draw well
   with the photo unplaced (centred, filling) in the grid, accept a
   placement once the host has set one, and **keep its bottom right
   corner clear** of words, because the pencil sits there on the picker
   tile.

## 3. What to build for each look

One new part per look: **Invite**. It draws the invite from what the plan
already knows. It stores nothing and decides nothing.

What it is given:

- the plan's name. It can be empty; then the place name is the headline.
- the day and time
- the place, and for a plan with several stops, the places in order
- the host's first name
- optionally the host's background photo and how they fitted it (the
  drag and zoom from the "fit it" screen)
- the size it is being drawn at

Where it is drawn, so each look's invite must hold up at all four sizes:

| Where | Roughly |
|---|---|
| Cover on the card | full card width, about 366 wide on a phone |
| The invite page for people without the app | full screen width |
| Picker tile | about 150 wide |
| Thumbnail (Activity row, settings row, the form's row) | about 44 wide |

At thumbnail size the words can't be read. The invite should still be
recognisable as that look by its colour and shape.

Suggested fit with the looks standard (NOTES.md, "Adding a new look"): an
`Invite` part in each look's parts file and its entry in
`src/components/nightLooks.js`, with the 5 x 7 layout maths as pure
functions tested in `lib/looks.test.js`. The card and the form should
never name a look to draw an invite, the same as today.

**Plain needs one too.** Plain is not a look and has no parts file, but a
host on a plain album still needs an app-drawn invite to choose. The
design chat's lime "Poster" is a reasonable starting point for it.

## 4. States to mock before building (canvas first, as for any look)

For each look, on the looks canvas, and Mark says yes before any build:

1. No photo: the look's own background.
2. With the host's photo behind it, over three very different pictures:
   a dark one, a bright one, a busy one. The words must stay readable in
   all three without the host doing anything.
3. A long name ("Renasha and Dom's engagement drinks") and no name.
4. A plan with several stops.
5. The four sizes in the table above.
6. As the cover on that look's own card, with no photos yet (invite,
   people, replies, one "add photos" button).
7. As the cover on a different look's card. Because the choices are
   separate, a Magazine invite can sit above a Darkroom album. It doesn't
   have to look planned, but it shouldn't look broken.

## 5. Rules carried over from the looks standard

- Photos are never altered. A host's background photo is positioned and
  may sit under a tint or gradient drawn by the look; the stored picture
  is untouched.
- No em-dashes in any words on the invite. No emoji in the app's own
  words. Don't add new user-facing "night".
- Fonts self-hosted under `public/fonts/<look>/`; CSS classes keep the
  look's prefix.
- Phone first at 390px.
- The invite page for people without the app has a reply form on it, and
  the house rule is no logos or wordmarks on forms. Keep the Flanit mark
  off the invite itself.
- Tense comes from the clock. The invite is for a plan that is coming up;
  nothing new should store a state.

## 6. Who owns what (three chats, one writer per file)

- **This brief's chat (album looks):** each look's `Invite` part, the
  looks canvas mock-ups, `nightLooks.js`, `lib/looks.js`, the layout
  tests.
- **The plan chat (the other brief):** where an invite is kept, the
  picker, the "fit it" screen, the upload, the cover slot on the card,
  the invite page, RSVPs. It calls each look's `Invite` part through
  `nightLooks.js`. It owns `CheckinForm.js` and `CheckinThreadSheet.js`.
- **The design chat:** mock-ups and these briefs. It is not building
  either of these.

This work is stage 6 of the plan brief. The plan chat needs the `Invite`
parts to exist before its picker can show real designs; until then its
picker can ship with "Your own" only.

## 7. Open questions (Mark's to answer)

1. **Does choosing a look's invite also set the album to that look?**
   Suggestion: yes, as a starting point the host can change, and only if
   they haven't already chosen a look. Never the other way round, and
   never locked.
2. **Two covers.** Some looks already have a Cover part: the first photo
   as the header (Magazine). The invite is now also a cover. Once photos
   arrive, a card could have the invite and then the look's photo cover
   straight under it. Suggestion: the invite stays on top, and the look's
   photo cover becomes an ordinary first photo on cards that have an
   invite. Needs Mark's eye on a mock-up.
3. **Does every look get exactly one invite, or can a look have a few?**
   Suggestion: one each to start.
4. **The invite as the link preview.** When the host pastes the link into
   a chat, should the preview picture be the invite? Suggestion: yes,
   later; it is a separate piece of work (`api/share.js`).

## Built Dec 24 (album looks chat)

Mark approved the mock-ups (canvas rows "Invites" and "Reply box, link
banner and guest list") and said build. What shipped, and how:

- **Drawn live, not baked.** An app-drawn invite is a React part laid out
  at 366 x 512 and scaled by width (`InviteFrame`), so the same drawing is
  the card's cover, the invite page, the picker tile and the thumbnail.
  Nothing is rendered to a picture. Stored as `activity_invites.kind` =
  `plain` / `darkroom` / `magazine` / `sheet` (an uploaded design stays
  `upload`), with the host's photo in `bg_path`. No SQL was needed.
- **Where the parts live:** `Invite` in each look's parts file,
  `PlainInvite.js` for Plain, all behind `DrawnInvite` and
  `INVITE_CHOICES` at the foot of `nightLooks.js`. Words and sizes are
  pure functions in `lib/looks.js` (`inviteWords`, `inviteTitleSize`,
  `inviteScale`), tested.
- **The picker** is in the card's settings, "Invite design": the four
  designs, "Your own", and "Your photo behind it". Choosing an invite
  never touches the album's look.
- **Contact sheet's red pen line** is dropped only when the invite sits on
  a Contact sheet card (Mark, Dec 24).
- **The three plan boxes** wear the look (`PlanSkins.js`). Mark agreed the
  banner is pink on Darkroom and red on Magazine and Contact sheet.

Not built yet: the pencil on a tile (the corner is kept clear for it), the
picker on the set-up form (it still takes "your own" only), a link-preview
picture for drawn invites, and a canvas pass on the awkward cases (very
long names, dark or busy photos) beyond the long-name and several-stops
checks done in code.
