// THE ONE CHECK-IN FORM (Aug, Mark: "combine the check in experiences...
// the been draw to be the standard" + "It should stay on the same page you
// are on"). Extracted from BeenScreen so it can OVERLAY any page — map,
// profile, a results board — with no tab switch. Four doors, one form:
//   venue card "Check in"  → venue prefilled, Right now selected
//   the + menu "Check in"  → empty form, search open, Right now selected
//   Been "+ Add"           → date mode (yesterday)
//   scheduler album prompt → date mode, plan's date+time, invitees riding
// PRESENCE IS THE TOGGLE: "Show on live map" (default off) is the only
// thing that puts anyone on live surfaces — never the timestamp.
//
// Mounted by App when `prefill` exists; unmounts on close, so state
// initializers read the prefill directly (fresh mount per open).
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { MapPin, Home, Plus, ChevronRight, Check } from "lucide-react";
import { FriendAvatar } from "./FriendAvatar";
import { supabase } from "../supabaseClient";
import { sendPush } from "../lib/push";
import { InviteFit } from "./InviteFit";
import { saveInvite, needsInviteSql } from "../lib/invites";
import { saveAskRsvps, needsRsvpSql } from "../lib/rsvp";
import { fetchPlanLink, mintPlanLink } from "../lib/planLinks";
import {
  searchPlaces,
  addGooglePlace,
  createPersonalPlace,
} from "../lib/venueSearch";

function localDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function CheckinForm({ userId, prefill, onClose, onCreated, showToast }) {
  const todayStr = localDateStr();
  // EVENT VARIANT (Aug 30) — same form, deliberate tier. Date-only future,
  // Collect photos + Open guest list toggles (both born ON), NO Who (Mark:
  // dropped until accepting can honestly mean attending), NO live-map toggle
  // (presence is a choice made on the night, never at planning time).
  const isEvent = prefill?.event === true;
  const [addLabel, setAddLabel] = useState("");
  const [addQ, setAddQ] = useState("");
  const [addResults, setAddResults] = useState([]);
  const [addGoogle, setAddGoogle] = useState([]);
  const [addingPlaceId, setAddingPlaceId] = useState(null);
  const [addVenues, setAddVenues] = useState(() =>
    prefill?.venue ? [prefill.venue] : []
  );
  const [addSearching, setAddSearching] = useState(() => !prefill?.venue);
  const [addBlurred, setAddBlurred] = useState(false);
  const [addMode, setAddMode] = useState(() =>
    prefill?.mode === "now" && prefill?.event !== true ? "now" : "date"
  );
  // THE DAY STARTS BLANK on the Coming up and Been doors (Dec 22 brief,
  // Mark: "the date is the most important part. So it should maybe be the
  // first thing we get"). Doors that already know the day (a venue card,
  // the scheduler, a board) still arrive with it; Right now stays now.
  const [addDate, setAddDate] = useState(() =>
    prefill?.date
      ? prefill.date
      : prefill?.mode === "now" || prefill?.event === true
      ? localDateStr()
      : ""
  );
  // Which door opened a blank form: only words (title, the picker's first
  // suggestion) lean on it until a day is picked. Never stored.
  const doorTense = prefill?.tense === "past" ? "past" : "future";
  const [addTime, setAddTime] = useState(() => prefill?.time || "");
  // WHEN IS A ROW (Dec 22 brief, Mark: "No pills for When or Who"). Empty
  // it reads "Pick a day and time"; filled it reads the answer with
  // "Change". It opens a small picker inside the form's own layer, the
  // same pattern as the friends list. The picker works on a draft and
  // only "set" applies it.
  const [whenOpen, setWhenOpen] = useState(false);
  const [whenDraft, setWhenDraft] = useState({ mode: "date", date: "", time: "" });
  function whenLabel() {
    if (addMode === "now") return "Right now";
    if (!addDate) return "";
    const d = new Date(`${addDate}T${addTime || "19:00"}`);
    const day = d.toLocaleDateString("en-AU", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    if (addDate < localDateStr()) return day; // past: no clock time shown
    const t = d.toLocaleTimeString("en-AU", {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${day} · ${t}`;
  }
  function openWhen() {
    const DAY = 24 * 60 * 60 * 1000;
    setWhenDraft({
      mode: addMode,
      date:
        addDate ||
        localDateStr(
          new Date(Date.now() + (doorTense === "past" ? -DAY : DAY))
        ),
      time: addTime || "19:00",
    });
    setWhenOpen(true);
  }
  function applyWhen() {
    if (whenDraft.mode === "now") {
      setAddMode("now");
      if (!addDate) setAddDate(localDateStr());
    } else {
      if (!whenDraft.date) return;
      setAddMode("date");
      setAddDate(whenDraft.date);
      setAddTime(whenDraft.time || "");
    }
    setWhenOpen(false);
  }
  // THE DAY DECIDES THE ROWS under the fixed four (When, What, Where, Who).
  // Derived from the chosen day, never stored (tense comes from the clock).
  const dayKind =
    addMode === "now"
      ? "now"
      : !addDate
      ? "none"
      : addDate >= todayStr
      ? "future"
      : "past";
  // THE INVITE (Dec 22, brief stage 3): future plans only, optional. "Your
  // own" for now: pick a picture, fit it to the 5 x 7 invite shape, and it
  // becomes the card's cover. Held here until save (the plan has no id
  // yet), then stored on the plan. Separate from the album look, always.
  const [invite, setInvite] = useState(null); // { blob, url }
  const [inviteFile, setInviteFile] = useState(null); // picked, being fitted
  const inviteInput = useRef(null);
  useEffect(
    () => () => {
      if (invite?.url) URL.revokeObjectURL(invite.url);
    },
    [invite]
  );
  // ASK FOR RSVPS (Dec 22): future plans, starts on (the column's default).
  const [askRsvps, setAskRsvps] = useState(true);
  const [addShowLive, setAddShowLive] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  // WHO? (Aug 21, Mark: "should we ask users to add their friends at this
  // level, rather than downstream?") — the old CheckinSheet asked at
  // check-in time; the unified form lost it. Optional friend chips; the
  // selected ride the existing invitee pipeline (consent tag + push).
  // Session-door invitees arrive pre-filled and merge in.
  const [friends, setFriends] = useState(null); // null = loading
  const [whoIds, setWhoIds] = useState(() => new Set(prefill?.invitees || []));
  const [whoQ, setWhoQ] = useState(""); // search inside the friends list
  const [whoOpen, setWhoOpen] = useState(false);
  const [topIds, setTopIds] = useState([]); // my top friends, listed first
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const { data: fr } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      const ids = Array.from(
        new Set(
          (fr || []).map((f) =>
            f.requester_id === userId ? f.addressee_id : f.requester_id
          )
        )
      );
      if (ids.length === 0) {
        if (!cancelled) setFriends([]);
        return;
      }
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", ids)
        .order("display_name", { ascending: true });
      if (!cancelled) setFriends(profs || []);
      // Top friends lead the list. A miss just means one flat list.
      const { data: me } = await supabase
        .from("profiles")
        .select("top_friends")
        .eq("id", userId)
        .maybeSingle();
      if (!cancelled) setTopIds(me?.top_friends || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);
  function toggleWho(id) {
    setWhoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const addInvitees = Array.from(whoIds);
  // EVENT toggle — Collect photos maps to is_album (the event's album is
  // the point). "Open guest list" was REMOVED Aug 30 (Mark: "not at all
  // good for people not on it") — it governed a Flanit-only door that
  // wasn't built; it returns with the guest package (anon invite + RSVP +
  // public ?when= page + cover), all at once or not at all. The card's
  // settings toggle still controls guests_can_invite on any night.
  // Oct 10 (Mark): the toggle now lives on EVERY tense's form, not just
  // events. Events keep default ON (the organiser came for it); casual
  // nights default OFF (the album stays opt-in).
  const [collectPhotos, setCollectPhotos] = useState(
    () => prefill?.event === true
  );
  // PERSONAL ADDRESS (Aug 30, Mark: "What if it's a personal address?") —
  // suburb goes on the personal venue row (world sees "Mark's house party ·
  // Fitzroy" and nothing more); the street address goes to
  // activity_private_place, readable only by the guest list. Never on venues:
  // venue reads are open by design (personal_places.sql).
  const [placeSuburb, setPlaceSuburb] = useState("");
  const [placeAddress, setPlaceAddress] = useState("");
  const [suburbTouched, setSuburbTouched] = useState(false);
  const personalVenue =
    addVenues[0]?.source === "personal" ? addVenues[0] : null;
  // LET GUESTS INVITE OTHERS (Dec 23, Mark: asked at set-up, not only behind
  // the cog). Follows the place until the host taps it: on for a venue, off
  // for someone's home. null = not touched.
  const [guestsInviteChoice, setGuestsInviteChoice] = useState(null);
  const guestsInvite = guestsInviteChoice ?? !personalVenue;
  // BORN-ALBUM (Aug 21): the scheduler door creates the album directly —
  // its own popup already asked, so the post-save prompt must not double-ask.
  // Events fold in: the Collect photos toggle IS the album answer.
  const bornAlbum = prefill?.album === true || collectPhotos;

  useEffect(() => {
    const q = addQ.trim();
    if (q.length < 2) {
      setAddResults([]);
      setAddGoogle([]);
      return;
    }
    const t = setTimeout(async () => {
      const { venues, google } = await searchPlaces(q, userId);
      setAddResults(venues);
      setAddGoogle(google);
    }, 250);
    return () => clearTimeout(t);
  }, [addQ, userId]);

  function pickVenue(v) {
    if (!v) return;
    setAddVenues((prev) =>
      prev.some((x) => x.id === v.id) ? prev : [...prev, v]
    );
    if (v.source === "personal" && v.suburb) setPlaceSuburb(v.suburb);
    setAddSearching(false);
    setAddQ("");
    setAddResults([]);
    setAddGoogle([]);
  }

  async function pickGooglePlace(r) {
    if (addingPlaceId) return;
    setAddingPlaceId(r.place_id);
    try {
      pickVenue(await addGooglePlace(r.place_id));
    } catch (e) {
      console.error("Google check-in pick failed:", e);
      showToast?.("Couldn't add that place");
    }
    setAddingPlaceId(null);
  }

  async function confirmAddNight() {
    const first = addVenues[0];
    if (!first || addSaving) return;
    if (addMode === "date" && !addDate) return;
    setAddSaving(true);
    // "Right now" = the actual clock time. A dated TODAY/FUTURE night lands
    // at its chosen time (default 7pm); a PAST night lands at 8pm, inside
    // the ±12h same-night window.
    const isNow = addMode === "now";
    let ts;
    if (isNow) ts = new Date();
    else if (addDate >= todayStr)
      ts = new Date(`${addDate}T${addTime || "19:00"}:00`);
    else ts = new Date(`${addDate}T20:00:00`);
    // Events are never live at creation — the choice becomes honest on the
    // night, from the card, not three weeks out.
    const liveEligible =
      !isEvent && (isNow || (addMode === "date" && addDate >= todayStr));
    const showLive = liveEligible && addShowLive;
    const W = 12 * 60 * 60 * 1000;
    // Already have a check-in that night? Open it instead of a dupe twin.
    const { data: existing } = await supabase
      .from("activities")
      .select("id, created_at, label")
      .eq("user_id", userId)
      .eq("venue_id", first.id)
      .eq("kind", "checkin")
      .gte("created_at", new Date(ts.getTime() - W).toISOString())
      .lte("created_at", new Date(ts.getTime() + W).toISOString())
      .limit(1);
    const label = addLabel.trim() || null;
    let act = existing?.[0] || null;
    // Reopening an existing plain night through the album door (scheduler)
    // or the event door flips the tier up — own row, plain update.
    if (act && (bornAlbum || isEvent)) {
      const up = {};
      if (bornAlbum) up.is_album = true;
      if (isEvent) up.is_event = true;
      await supabase.from("activities").update(up).eq("id", act.id);
    }
    if (act && label && !act.label) {
      const { error: lblErr } = await supabase
        .from("activities")
        .update({ label })
        .eq("id", act.id);
      if (lblErr) console.error("Check-in label update failed:", lblErr);
      else act = { ...act, label };
    }
    if (!act) {
      const { data: inserted, error } = await supabase
        .from("activities")
        .insert({
          user_id: userId,
          kind: "checkin",
          venue_id: first.id,
          label,
          created_at: ts.toISOString(),
          show_live: showLive,
          is_album: bornAlbum, // night-level flag lives on the root
          is_event: isEvent,
          // guests_can_invite deliberately NOT written — the DB default
          // rules until the guest package lands; the card's settings
          // toggle remains the control.
        })
        .select("id, created_at, label")
        .single();
      if (error) {
        console.error("Check-in failed:", error);
        showToast?.("Couldn't save. Try again");
        setAddSaving(false);
        return;
      }
      act = inserted;
    }

    // PERSONAL PLACE extras. Suburb → the venue row (own personal rows are
    // updatable; policy allows suburb, still never an address). Street
    // address → activity_private_place on the ROOT, guest-list-only by RLS.
    if (personalVenue) {
      const sub = placeSuburb.trim().slice(0, 40);
      if (sub && sub !== (personalVenue.suburb || "")) {
        const { error: subErr } = await supabase
          .from("venues")
          .update({ suburb: sub })
          .eq("id", personalVenue.id);
        if (subErr) console.error("Suburb update failed:", subErr);
      }
      const addr = placeAddress.trim().slice(0, 200);
      if (addr) {
        const { error: addrErr } = await supabase
          .from("activity_private_place")
          .upsert({ activity_id: act.id, address: addr });
        if (addrErr) console.error("Private address save failed:", addrErr);
      }
    }

    // AUTO-MINT the collect link for events with photos on (Aug 30, Mark:
    // the link was buried in settings). An event that toggled Collect
    // photos wants the link by definition — the card-face signpost reads
    // "Share" from birth instead of asking the owner to find a Create
    // button. Casual albums stay deliberate. Failure is silent: settings
    // can still mint.
    // Since Dec 23 a plan that asks for RSVPs gets its link here too: the
    // same one link is the invite before, and takes photos if that's on.
    const wantsInviteLink = !isEvent && dayKind === "future" && askRsvps;
    if ((collectPhotos || wantsInviteLink) && act?.id) {
      const existingLink = await fetchPlanLink(act.id);
      if (!existingLink) {
        const { error: linkErr } = await mintPlanLink(act.id, collectPhotos);
        if (linkErr) console.error("Link auto-mint failed:", linkErr);
      }
    }

    // RSVPs are on by default, so only "off" is written. After the insert,
    // so a missing column can never lose the plan.
    if (!askRsvps && !isEvent && dayKind === "future" && act?.id) {
      const { error: askErr } = await saveAskRsvps(act.id, false);
      if (askErr) {
        console.error("RSVP switch save failed:", askErr);
        showToast?.(
          needsRsvpSql(askErr)
            ? "Plan saved. Turning RSVPs off needs the database update first."
            : "Plan saved, but RSVPs are still on. Turn them off in the card's settings."
        );
      }
    }

    // Same shape: guests may invite by default, so only "off" is written.
    if (!guestsInvite && !isEvent && dayKind === "future" && act?.id) {
      const { data: permRows, error: permErr } = await supabase
        .from("activities")
        .update({ guests_can_invite: false })
        .eq("id", act.id)
        .select("id");
      // RLS-filtered updates return success with ZERO rows, so check both.
      if (permErr || !permRows?.length) {
        console.error("Guest invites switch save failed:", permErr);
        showToast?.(
          "Plan saved, but guests can still invite others. Turn it off in the card's settings."
        );
      }
    }

    // THE INVITE rides the plan's root. A failure never loses the plan: it
    // is saved, and the invite can be added again from the card's settings.
    if (invite?.blob && act?.id && new Date(act.created_at).getTime() > Date.now()) {
      try {
        await saveInvite(userId, act.id, invite.blob);
      } catch (e) {
        console.error("Invite save failed:", e);
        showToast?.(
          needsInviteSql(e)
            ? "Plan saved. Invite designs need the database update first."
            : "Plan saved, but the invite design didn't. Add it from the card's settings."
        );
      }
    }

    // The trail: legs point at the root via joined_from — the cluster folds
    // them into one card, one album, one guest list (July 31 doctrine).
    const rest = addVenues.slice(1);
    if (rest.length > 0) {
      const legs = rest.map((v, i) => ({
        user_id: userId,
        kind: "checkin",
        venue_id: v.id,
        label: null,
        joined_from: act.id,
        created_at: new Date(
          new Date(act.created_at).getTime() + (i + 1) * 60 * 60 * 1000
        ).toISOString(),
        show_live: showLive, // one night, one visibility choice
      }));
      const { error: legErr } = await supabase.from("activities").insert(legs);
      if (legErr) {
        console.error("Check-in legs failed:", legErr);
        showToast?.("Added the night, but some places didn't save");
      }
    }

    // AUTO-INVITE the session's people (Aug, Mark) — pending tag + push on
    // the ROOT; 23505 (already tagged / self-requested) left alone.
    if (addInvitees.length > 0) {
      const future = new Date(act.created_at).getTime() > Date.now();
      const dateTxt = new Date(act.created_at).toLocaleDateString("en-AU", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
      for (const uid of addInvitees) {
        if (!uid || uid === userId) continue;
        const { error: tagErr } = await supabase
          .from("activity_tags")
          .insert({ activity_id: act.id, tagged_user_id: uid });
        if (!tagErr) {
          sendPush(
            uid,
            future ? "You're on the plan 🎉" : "You've been checked in",
            future
              ? `${label || first.name} · ${dateTxt}. Accept to join the night`
              : `${label || first.name}. Accept to add it to your Been list`
          );
        } else if (tagErr.code !== "23505") {
          console.error("Auto-invite failed:", tagErr);
        }
      }
    }

    onCreated?.({
      activityId: act.id,
      ownerId: userId,
      ownerName: "You",
      ownerProfile: null,
      venueName: first.name,
      label: act.label || null,
      venueObj: first,
      timestamp: act.created_at,
      bornAlbum, // App skips the album prompt when the door already asked
      isEvent, // App opens the card as the share moment
      // Oct 10 (Mark): the Collect photos toggle is the intent signal —
      // ON means they came for the link, so the card opens straight onto
      // settings where the auto-minted link + QR are waiting.
      // Dec 22 (brief ruling 11): never settings. The card now shows the
      // link in a banner the moment it opens.
      openSettings: false,
    });
  }

  // RIGHT NOW, SIMPLER (Dec 21, Mark): What, Where, When, Who, one
  // live-map switch. The name came back the same day (Mark: "All cards
  // whether future or past or now, have a what"). No photo-link switch
  // (photos still go on from the card). Tapping "change" to a date brings the
  // fuller form back, because that is the other tenses' form.
  const simpleNow = !isEvent && addMode === "now";
  // Words for a form with no day yet follow the door that opened it.
  const wordTense = dayKind === "none" ? doorTense : dayKind;
  const whoPicked = (friends || []).filter((p) => whoIds.has(p.id));
  const whoFirst = (p) => (p.display_name || "Friend").split(" ")[0];
  const whoSummary =
    whoPicked.length <= 2
      ? whoPicked.map(whoFirst).join(" and ")
      : `${whoFirst(whoPicked[0])}, ${whoFirst(whoPicked[1])} + ${whoPicked.length - 2} more`;
  const whoMatch = (friends || []).filter((p) => {
    const q = whoQ.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.display_name || "").toLowerCase().includes(q) ||
      (p.username || "").toLowerCase().includes(q)
    );
  });
  const whoTop = whoMatch
    .filter((p) => topIds.includes(p.id))
    .sort((a, b) => topIds.indexOf(a.id) - topIds.indexOf(b.id));
  const whoRest = whoMatch.filter((p) => !topIds.includes(p.id));
  const whoGroups =
    whoTop.length > 0 && whoRest.length > 0
      ? [
          { title: "Top friends", rows: whoTop },
          { title: "Everyone", rows: whoRest },
        ]
      : whoMatch.length > 0
      ? [{ title: null, rows: whoMatch }]
      : [];
  function closeWho() {
    setWhoOpen(false);
    setWhoQ("");
  }

  const whatBlock = (
    <>
        {/* What / Where / When (Mark, Aug 20) — three questions, no more
            words. Also settles audit #4: flat labels beat mode-aware ones. */}
        <label className="mt-3 fl-display block text-sm font-bold leading-none text-[#1a3025] mb-1.5">
          What?
        </label>
        <input
          value={addLabel}
          onChange={(e) => setAddLabel(e.target.value)}
          placeholder="Renasha's birthday (optional)"
          maxLength={80}
          className="w-full h-12 px-4 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025] mb-3"
        />
    </>
  );
  const whereBlock = (
    <>
        <label className="fl-display block text-sm font-bold leading-none text-[#1a3025] mb-1.5">
          Where?
        </label>
        {addVenues.map((v, i) => (
          <div
            key={v.id}
            className="flex h-12 items-center gap-2.5 rounded-[13px] bg-white px-3.5 mb-1.5 shadow-[inset_0_0_0_1.5px_#1a3025]"
          >
            <MapPin size={15} className="shrink-0 text-[#1a3025]" />
            <span className="fl-display flex-1 min-w-0 truncate pt-[2px] text-base font-bold text-[#1a3025]">
              {v.name}
            </span>
            {i > 0 && (
              <span className="text-[11px] text-[#1a3025]/60 shrink-0">then</span>
            )}
            <button
              type="button"
              aria-label={`Remove ${v.name}`}
              onClick={() =>
                setAddVenues((prev) => prev.filter((x) => x.id !== v.id))
              }
              className="text-xs text-[#1a3025]/75 underline shrink-0"
            >
              Remove
            </button>
          </div>
        ))}
        {!addSearching ? (
          <button
            type="button"
            onClick={() => setAddSearching(true)}
            className="mt-1 mb-1 text-xs text-[#1a3025] underline underline-offset-2"
          >
            + Add another location
          </button>
        ) : (
          <>
            <input
              value={addQ}
              onChange={(e) => {
                setAddQ(e.target.value);
                setAddBlurred(false);
              }}
              onBlur={() => setAddBlurred(true)}
              placeholder="Search for the place, or type your own"
              className="w-full h-12 px-4 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025]"
            />
            {addVenues.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setAddSearching(false);
                  setAddQ("");
                  setAddResults([]);
                  setAddGoogle([]);
                }}
                className="mt-1.5 text-xs text-[#1a3025]/75 underline underline-offset-2"
              >
                Cancel
              </button>
            )}
            <div className="mt-2 space-y-1">
              {addResults.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => pickVenue(v)}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-left active:scale-[0.99] transition"
                >
                  <MapPin size={15} className="shrink-0 text-[#1a3025]/60" />
                  <span className="flex-1 min-w-0 truncate text-[15px] text-[#1a3025]">
                    {v.name}
                  </span>
                  {v.suburb && (
                    <span className="text-[11px] text-[#1a3025]/60 shrink-0">
                      {v.suburb}
                    </span>
                  )}
                </button>
              ))}
              {addGoogle.length > 0 && (
                <>
                  <p className="px-2 pt-2 text-[10px] font-medium uppercase tracking-wide text-[#1a3025]/60">
                    More places
                  </p>
                  {addGoogle.map((r) => (
                    <button
                      key={r.place_id}
                      type="button"
                      disabled={!!addingPlaceId}
                      onClick={() => pickGooglePlace(r)}
                      className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-left active:scale-[0.99] transition disabled:opacity-50"
                    >
                      <MapPin size={15} className="shrink-0 text-[#1a3025]/40" />
                      <span className="flex-1 min-w-0 truncate text-[15px] text-[#1a3025]">
                        {r.name}
                      </span>
                      <span className="text-[11px] text-[#1a3025]/60 shrink-0 truncate max-w-[110px]">
                        {addingPlaceId === r.place_id ? "Adding…" : r.address || ""}
                      </span>
                    </button>
                  ))}
                </>
              )}
              {addQ.trim().length >= 2 && (
                <div
                  className={`mt-2 rounded-xl border p-2.5 transition ${
                    addBlurred && addResults.length === 0
                      ? "border-[#1a3025] bg-[#90f972]"
                      : "border-[#1a3025]/20 bg-white"
                  }`}
                >
                  <button
                    type="button"
                    disabled={addingPlaceId === "personal"}
                    onClick={async () => {
                      setAddingPlaceId("personal");
                      const v = await createPersonalPlace(addQ, userId);
                      setAddingPlaceId(null);
                      if (v) pickVenue(v);
                      else showToast?.("Couldn't add that place");
                    }}
                    className="w-full flex items-center gap-2.5 text-left active:scale-[0.99] transition disabled:opacity-50"
                  >
                    <Home size={15} className="shrink-0 text-[#1a3025]" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-[#1a3025] truncate">
                        Use "{addQ.trim()}"
                      </span>
                      <span className="block text-[13px] leading-snug text-[#1a3025]/75">
                        A place of your own — just a name. No address, and it
                        won't appear on the map.
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* PERSONAL PLACE extras (Aug 30) — suburb is the only location the
            world ever sees ("Mark's house party · Fitzroy"); the street
            address is event-only and guest-list-only. */}
        {personalVenue && (
          <div className="mt-1 mb-1">
            {isEvent && (
              <>
                <input
                  value={placeAddress}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPlaceAddress(val);
                    // Guess the suburb from the last comma part until edited.
                    if (!suburbTouched) {
                      const parts = val.split(",");
                      if (parts.length > 1)
                        setPlaceSuburb(parts[parts.length - 1].trim());
                    }
                  }}
                  placeholder="Street address (optional)"
                  maxLength={200}
                  className="w-full h-12 px-4 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025] mb-1"
                />
                <p className="mb-2 px-1 text-xs text-[#1a3025]/60">
                  Only your guest list ever sees the address.
                </p>
              </>
            )}
            <input
              value={placeSuburb}
              onChange={(e) => {
                setSuburbTouched(true);
                setPlaceSuburb(e.target.value);
              }}
              placeholder="Suburb (optional)"
              maxLength={40}
              className="w-full h-12 px-4 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025] mb-1"
            />
            <p className="mb-1 px-1 text-xs text-[#1a3025]/60">
              Friends only ever see the suburb.
            </p>
          </div>
        )}
    </>
  );
  const whoBlock = (
    <>
        {/* WHO? — optional; selected friends get the consent tag + push on
            save. ONE ROW THAT OPENS A LIST (Dec 21, Mark: "I don't like the
            who being pills. Once you get a few friends it's not great").
            The row stays one line tall at 5 friends or 150; the list puts
            top friends first and has its own search. EVENTS skip Who
            entirely (Aug 30 ruling). */}
        {!isEvent && friends && friends.length > 0 && (
          <>
            <label className="mt-3 fl-display block text-sm font-bold leading-none text-[#1a3025] mb-1.5">
              Who? <span className="font-normal text-[#1a3025]/60">(optional)</span>
            </label>
            {whoIds.size === 0 ? (
              <button
                type="button"
                onClick={() => setWhoOpen(true)}
                className="mb-1 flex h-12 w-full items-center gap-2.5 rounded-[13px] bg-white px-3.5 text-left shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-[0.99] transition"
              >
                <Plus size={17} className="shrink-0 text-[#1a3025]/60" />
                <span className="flex-1 text-base text-[#1a3025]/60">Add friends</span>
                <ChevronRight size={18} className="shrink-0 text-[#1a3025]/60" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setWhoOpen(true)}
                className="mb-1 flex h-14 w-full items-center gap-2.5 rounded-[13px] bg-white px-3.5 text-left shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-[0.99] transition"
              >
                <span className="flex shrink-0">
                  {whoPicked.slice(0, 3).map((p, i) => (
                    <span
                      key={p.id}
                      className={`rounded-full ring-2 ring-white ${i > 0 ? "-ml-2.5" : ""}`}
                    >
                      <FriendAvatar profile={p} small />
                    </span>
                  ))}
                </span>
                <span className="fl-display min-w-0 flex-1 truncate pt-[2px] text-base font-bold text-[#1a3025]">
                  {whoSummary}
                </span>
                <span className="shrink-0 text-[13px] text-[#1a3025]/75 underline">
                  Change
                </span>
              </button>
            )}
            {whoIds.size > 0 && (
              <p className="mb-2 px-1 text-xs text-[#1a3025]/60">
                They'll be asked before their friends see anything.
              </p>
            )}
          </>
        )}
    </>
  );
  const inviteBlock = (dayKind === "future" || isEvent) && (
    <>
        <label className="mt-3 fl-display block text-sm font-bold leading-none text-[#1a3025] mb-1.5">
          Invite design <span className="font-normal text-[#1a3025]/60">(optional)</span>
        </label>
        <input
          ref={inviteInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) setInviteFile(f);
          }}
        />
        {!invite ? (
          <button
            type="button"
            onClick={() => inviteInput.current?.click()}
            className="mb-1 flex h-12 w-full items-center gap-2.5 rounded-[13px] bg-white px-3.5 text-left shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-[0.99] transition"
          >
            <Plus size={17} className="shrink-0 text-[#1a3025]/60" />
            <span className="flex-1 text-base text-[#1a3025]/60">
              Add your own design
            </span>
            <ChevronRight size={18} className="shrink-0 text-[#1a3025]/60" />
          </button>
        ) : (
          <div className="mb-1 flex h-16 w-full items-center gap-3 rounded-[13px] bg-white px-3 shadow-[inset_0_0_0_1.5px_#1a3025]">
            <img
              src={invite.url}
              alt="Your invite design"
              className="h-14 w-10 shrink-0 rounded-[6px] object-cover"
            />
            <span className="fl-display min-w-0 flex-1 truncate pt-[2px] text-base font-bold text-[#1a3025]">
              Your invite design
            </span>
            <button
              type="button"
              onClick={() => setInvite(null)}
              className="shrink-0 text-[13px] text-[#1a3025]/75 underline"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() => inviteInput.current?.click()}
              className="shrink-0 text-[13px] text-[#1a3025]/75 underline"
            >
              Change
            </button>
          </div>
        )}
        <p className="mb-1 px-1 text-xs text-[#1a3025]/60">
          {invite
            ? "It sits at the top of the card, shown as it is."
            : "A picture you made, like a Canva design. It becomes the top of the card."}
        </p>
    </>
  );
  const whenBlock = (
    <>
        <label className="fl-display block text-sm font-bold leading-none text-[#1a3025] mb-1.5">
          When?
        </label>
        {dayKind === "none" ? (
          <button
            type="button"
            onClick={openWhen}
            className="flex h-12 w-full items-center gap-2.5 rounded-[13px] bg-white px-3.5 text-left shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-[0.99] transition"
          >
            <span className="flex-1 text-base text-[#1a3025]/60">
              Pick a day and time
            </span>
            <ChevronRight size={18} className="shrink-0 text-[#1a3025]/60" />
          </button>
        ) : (
          <button
            type="button"
            onClick={openWhen}
            className="flex h-12 w-full items-center gap-2.5 rounded-[13px] bg-white px-3.5 text-left shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-[0.99] transition"
          >
            <span className="fl-display min-w-0 flex-1 truncate pt-[2px] text-base font-bold text-[#1a3025]">
              {whenLabel()}
            </span>
            <span className="shrink-0 text-[13px] text-[#1a3025]/75 underline">
              Change
            </span>
          </button>
        )}
    </>
  );
  const togglesBlock = (
    <>
        {isEvent ? (
          <>
            {/* Collect photos (default ON). No live-map toggle (events are
                never live at creation) and no guest-list toggle (removed
                Aug 30 — returns with the guest package). */}
            <div className="mb-3 rounded-[13px] bg-white px-3.5 py-3 shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
              <div className="flex items-center gap-3">
                <span className="flex-1">
                  <span className="block fl-display text-base font-bold leading-tight text-[#1a3025]">
                    Collect photos
                  </span>
                  <span className="block text-[13px] leading-snug text-[#1a3025]/75">
                    A link or QR for people not on Flanit. Guests upload images
                    and video to your album.
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={collectPhotos}
                  onClick={() => setCollectPhotos((v) => !v)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    collectPhotos ? "bg-[#1a3025]" : "bg-[#1a3025]/20"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                      collectPhotos ? "left-[22px] bg-[#90f972]" : "left-0.5 bg-white"
                    }`}
                  />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* ONE TOGGLE BOX (Oct 10, Mark — the form was scrolling): live
             row only on live tenses, collect row on all three, sublabels
             render ONLY when a toggle is on. */
          dayKind !== "none" && (
          <div className="mb-3 rounded-[13px] bg-white overflow-hidden shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
            {(addMode === "now" ||
              dayKind === "future") && (
              <div className="px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex-1 fl-display text-base font-bold leading-tight text-[#1a3025]">
                    {addMode === "now"
                      ? "Add to live map"
                      : "Show on live map when it starts"}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={addShowLive}
                    onClick={() => setAddShowLive((v) => !v)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      addShowLive ? "bg-[#1a3025]" : "bg-[#1a3025]/20"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                        addShowLive ? "left-[22px] bg-[#90f972]" : "left-0.5 bg-white"
                      }`}
                    />
                  </button>
                </div>
                {(addShowLive || addMode === "now") && (
                  <p className="mt-1 text-[13px] leading-snug text-[#1a3025]/75">
                    {addMode === "now"
                      ? "Friends will be able to see that you are there right now."
                      : `Friends see you at ${
                          addVenues[0]?.name || "the spot"
                        } from ${addTime || "19:00"} on the day`}
                  </p>
                )}
              </div>
            )}
            {dayKind === "future" && (
              <div className="border-t-[1.5px] border-[#1a3025]/[0.12] px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex-1 fl-display text-base font-bold leading-tight text-[#1a3025]">
                    Ask for RSVPs
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Ask for RSVPs"
                    aria-checked={askRsvps}
                    onClick={() => setAskRsvps((v) => !v)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      askRsvps ? "bg-[#1a3025]" : "bg-[#1a3025]/20"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                        askRsvps ? "left-[22px] bg-[#90f972]" : "left-0.5 bg-white"
                      }`}
                    />
                  </button>
                </div>
                {askRsvps && (
                  <p className="mt-1 text-[13px] leading-snug text-[#1a3025]/75">
                    People on Flanit reply in the app. Everyone else replies
                    from a link you send.
                  </p>
                )}
              </div>
            )}
            {dayKind === "future" && (
              <div className="border-t-[1.5px] border-[#1a3025]/[0.12] px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex-1 fl-display text-base font-bold leading-tight text-[#1a3025]">
                    Let guests invite others
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Let guests invite others"
                    aria-checked={guestsInvite}
                    onClick={() => setGuestsInviteChoice(!guestsInvite)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      guestsInvite ? "bg-[#1a3025]" : "bg-[#1a3025]/20"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                        guestsInvite ? "left-[22px] bg-[#90f972]" : "left-0.5 bg-white"
                      }`}
                    />
                  </button>
                </div>
                <p className="mt-1 text-[13px] leading-snug text-[#1a3025]/75">
                  {guestsInvite
                    ? "Once they're in, they can add friends and share a link."
                    : "Only you can invite people."}
                </p>
              </div>
            )}
            {!simpleNow && (
            <div className="border-t-[1.5px] border-[#1a3025]/[0.12] px-3.5 py-3 first:border-t-0">
              <div className="flex items-center gap-3">
                <span className="flex-1 fl-display text-base font-bold leading-tight text-[#1a3025]">
                  Collect photos
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={collectPhotos}
                  onClick={() => setCollectPhotos((v) => !v)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    collectPhotos ? "bg-[#1a3025]" : "bg-[#1a3025]/20"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                      collectPhotos ? "left-[22px] bg-[#90f972]" : "left-0.5 bg-white"
                    }`}
                  />
                </button>
              </div>
              {/* The "not on Flanit" line stays in BOTH states (Oct 10,
                  Mark — it vanished when sublabels went on-only). */}
              <p className="mt-1 text-[13px] leading-snug text-[#1a3025]/75">
                A link or QR for people not on Flanit. Guests
                upload images and video to your album.
              </p>
            </div>
            )}
          </div>
          )
        )}
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-[4000]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-[#1a3025]/45"
      />
      <div
        className="absolute left-0 right-0 top-12 mx-auto max-w-sm fl-body bg-[#fdfbf9] text-[#1a3025] rounded-[18px] shadow-[0_18px_50px_rgba(26,48,37,0.35)] overflow-y-auto p-5"
        style={{ width: "calc(100% - 1.5rem)", maxHeight: "calc(100% - 130px)" }}
      >
        <div className="flex items-start justify-between mb-3">
          {/* TITLES ARE THE QUESTION IN TENSE (Mark, Oct 10) — "check in"
              retired from user-facing copy; the title morphs with the
              when-pill like everything else. */}
          <p className="fl-display pt-[5px] text-[26px] font-black leading-none tracking-[-0.02em]">
            {isEvent
              ? "Create an event"
              : wordTense === "now"
              ? "What's happening"
              : wordTense === "future"
              ? "What's the plan"
              : "What happened"}
          </p>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-90 transition text-sm"
          >
            ✕
          </button>
        </div>
        {/* Intro blurb: events only (Oct 10 — the casual form's two-line
            explainer was costing the Done button its place on screen). */}
        {isEvent && (
          <p className="text-[13px] leading-snug text-[#1a3025]/75 mb-3">
            The album's ready before the night. Anyone can add photos with
            your link, even without Flanit.
          </p>
        )}
        {/* ONE FIXED ORDER on every tense (Dec 22 brief): When, What, Where,
            Who. Changing the day only adds or removes rows underneath; the
            top four never move. */}
        {whenBlock}
        {whatBlock}
        {whereBlock}
        {whoBlock}
        {inviteBlock}
        <div className="h-3" />
        {togglesBlock}
        <button
          type="button"
          disabled={
            addSaving ||
            addVenues.length === 0 ||
            (addMode === "date" && !addDate)
          }
          onClick={confirmAddNight}
          className="fl-gothic lowercase w-full h-[52px] rounded-[13px] bg-[#90f972] text-2xl leading-none text-[#1a3025] active:scale-[0.99] transition disabled:bg-[#1a3025]/[0.12] disabled:text-[#1a3025]/60"
        >
          {/* DATE decides the CTA, never the clock (Mark, Aug 21: a right-
              now plan carries the decide moment, which is already seconds
              in the past by the time you read the button — comparing
              timestamps made the label flicker on the boundary). Today or
              future = "Done"; only genuinely past days = "Add to Been". */}
          {/* CTAs answer the title's question (Mark, Oct 10): I'm here /
              Make the plan / Add the night. */}
          {addSaving
            ? "Adding…"
            : isEvent
            ? "Create event"
            : dayKind === "none"
            ? addVenues.length === 0
              ? "Pick a day and a place"
              : "Pick a day first"
            : addVenues.length === 0
            ? "Pick a place first"
            : dayKind === "now"
            ? "I'm here"
            : dayKind === "future"
            ? "Make the plan"
            : "Add it"}
        </button>
      </div>
      {inviteFile && (
        <InviteFit
          file={inviteFile}
          showToast={showToast}
          onClose={() => setInviteFile(null)}
          onUse={(blob) => {
            setInvite({ blob, url: URL.createObjectURL(blob) });
            setInviteFile(null);
          }}
        />
      )}
      {/* THE WHEN PICKER (Dec 22). Same layer and pattern as the friends
          list below: no new z-index rung. Works on a draft; "set" applies. */}
      {whenOpen && (
        <div className="absolute inset-0 z-10">
          <button
            type="button"
            aria-label="Close day and time"
            onClick={() => setWhenOpen(false)}
            className="absolute inset-0 bg-[#1a3025]/45"
          />
          <div
            className="absolute inset-x-0 bottom-0 mx-auto max-w-sm overflow-y-auto overscroll-contain fl-body rounded-t-[18px] bg-[#fdfbf9] px-5 pb-5 pt-[18px] text-[#1a3025] shadow-[0_-10px_40px_rgba(26,48,37,0.25)]"
            style={{ maxHeight: "calc(100% - 70px)" }}
          >
            <div className="mb-3.5 flex items-center justify-between">
              <p className="fl-display pt-[5px] text-[26px] font-black leading-none tracking-[-0.02em]">
                When
              </p>
              <button
                type="button"
                aria-label="Close day and time"
                onClick={() => setWhenOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-90 transition"
              >
                ✕
              </button>
            </div>
            {!isEvent && (
              <div className="fl-display mb-3 flex bg-white rounded-full p-1 text-[15px] font-bold leading-none shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
                {[
                  ["now", "Right now"],
                  ["date", "Pick a day"],
                ].map(([m, txt]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setWhenDraft((d) => ({ ...d, mode: m }))}
                    className={`flex-1 h-9 rounded-full pt-[3px] transition ${
                      whenDraft.mode === m
                        ? "bg-[#1a3025] text-[#fdfbf9]"
                        : "text-[#1a3025]"
                    }`}
                  >
                    {txt}
                  </button>
                ))}
              </div>
            )}
            {whenDraft.mode === "date" && (
              <div className="mb-3 flex gap-2">
                <input
                  type="date"
                  aria-label="Day"
                  min={isEvent ? todayStr : undefined}
                  value={whenDraft.date}
                  onChange={(e) =>
                    setWhenDraft((d) => ({ ...d, date: e.target.value }))
                  }
                  className="flex-1 min-w-0 appearance-none text-left h-12 px-4 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] focus:outline-none focus:border-[#1a3025]"
                />
                {whenDraft.date >= todayStr && (
                  <input
                    type="time"
                    aria-label="Time"
                    value={whenDraft.time || "19:00"}
                    onChange={(e) =>
                      setWhenDraft((d) => ({ ...d, time: e.target.value }))
                    }
                    className="w-[136px] shrink-0 appearance-none text-left h-12 px-3 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] focus:outline-none focus:border-[#1a3025]"
                  />
                )}
              </div>
            )}
            <button
              type="button"
              disabled={whenDraft.mode === "date" && !whenDraft.date}
              onClick={applyWhen}
              className="fl-gothic lowercase w-full h-[52px] rounded-[13px] bg-[#90f972] text-2xl leading-none text-[#1a3025] active:scale-[0.99] transition disabled:bg-[#1a3025]/[0.12] disabled:text-[#1a3025]/60"
            >
              Set
            </button>
          </div>
        </div>
      )}
      {/* THE FRIENDS LIST (Dec 21) — sits inside the form's own fixed
          layer (already portalled to body), so no new z-index rung. Ticks
          apply straight away; the button and the X both just close. */}
      {whoOpen && (
        <div className="absolute inset-0 z-10">
          <button
            type="button"
            aria-label="Close friends list"
            onClick={closeWho}
            className="absolute inset-0 bg-[#1a3025]/45"
          />
          <div
            className="absolute inset-x-0 bottom-0 mx-auto flex max-w-sm flex-col fl-body rounded-t-[18px] bg-[#fdfbf9] text-[#1a3025] shadow-[0_-10px_40px_rgba(26,48,37,0.25)]"
            style={{ maxHeight: "calc(100% - 70px)" }}
          >
            <div className="shrink-0 px-5 pt-[18px]">
              <div className="mb-3.5 flex items-center justify-between">
                <p className="fl-display pt-[5px] text-[26px] font-black leading-none tracking-[-0.02em]">
                  {wordTense === "now"
                    ? "Who's with you"
                    : wordTense === "future"
                    ? "Who's coming"
                    : "Who was there"}
                </p>
                <button
                  type="button"
                  aria-label="Close friends list"
                  onClick={closeWho}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-90 transition"
                >
                  ✕
                </button>
              </div>
              <input
                value={whoQ}
                onChange={(e) => setWhoQ(e.target.value)}
                placeholder="Search your friends"
                className="mb-3.5 h-12 w-full rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white px-4 text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025]"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
              {whoGroups.length === 0 && (
                <p className="py-6 text-center text-sm text-[#1a3025]/75">
                  No friends match that.
                </p>
              )}
              {whoGroups.map((g) => (
                <div key={g.title || "all"} className="mb-4 last:mb-0">
                  {g.title && (
                    <p className="fl-display mb-2 text-base font-bold uppercase leading-none tracking-[0.1em] text-[#d64fd1]">
                      {g.title}
                    </p>
                  )}
                  <div className="overflow-hidden rounded-[18px] bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
                    {g.rows.map((p, i) => {
                      const on = whoIds.has(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          onClick={() => toggleWho(p.id)}
                          className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left ${
                            i > 0 ? "border-t-[1.5px] border-[#1a3025]/[0.12]" : ""
                          }`}
                        >
                          <FriendAvatar profile={p} />
                          <span className="min-w-0 flex-1">
                            <span className="fl-display block truncate text-base font-bold leading-tight text-[#1a3025]">
                              {p.display_name || "Friend"}
                            </span>
                            {p.username && (
                              <span className="block truncate text-[13px] leading-snug text-[#1a3025]/75">
                                @{p.username}
                              </span>
                            )}
                          </span>
                          <span
                            className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full ${
                              on
                                ? "bg-[#90f972] text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025]"
                                : "bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.35)]"
                            }`}
                          >
                            {on && <Check size={15} strokeWidth={3} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {wordTense === "future" && askRsvps && (
                <p className="mt-4 text-[13px] leading-snug text-[#1a3025]/75">
                  <span className="font-bold text-[#1a3025]">
                    Inviting someone not on Flanit?
                  </span>{" "}
                  You'll get a link to send them once you make the plan.
                </p>
              )}
            </div>
            <div
              className="shrink-0 border-t-[1.5px] border-[#1a3025]/[0.12] px-5 pt-3"
              style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
            >
              <button
                type="button"
                onClick={closeWho}
                className="fl-gothic lowercase h-[52px] w-full rounded-[13px] bg-[#90f972] text-2xl leading-none text-[#1a3025] active:scale-[0.99] transition"
              >
                {whoIds.size === 0
                  ? "done"
                  : `add ${whoIds.size} friend${whoIds.size === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
