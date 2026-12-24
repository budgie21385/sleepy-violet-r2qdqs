// Comment thread on a check-in. Opened from Activity items (a friend's
// check-in, or "commented on your check-in"). Visibility is enforced by
// activity_comments RLS: the audience is the CHECK-IN OWNER's friends — a
// commenter's own friends see nothing (see activity_comments_table.sql).
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Send, Plus, Settings, Home, Check } from "lucide-react";
import { InviteFit } from "./InviteFit";
import {
  fetchReplyTags,
  replyOf,
  tallyReplies,
  tallyLine,
  replyGoing,
  replyNotGoing,
  needsRsvpSql,
  saveAskRsvps,
} from "../lib/rsvp";
import {
  fetchPlanLink,
  everHadLink,
  mintPlanLink,
  setLinkPhotos,
  fetchLinkReplies,
  removeLinkReply,
  withLinkReplies,
  guestLine,
  needsLinkSql,
} from "../lib/planLinks";
import { GuestList } from "./GuestList";
import {
  fetchInvite,
  saveInvite,
  removeInvite,
  saveDrawnInvite,
  saveInviteBg,
  removeInviteBg,
  needsInviteSql,
} from "../lib/invites";

const TAG_SEARCH_THRESHOLD = 8; // chips-only below this many friends
const AVATAR_CAP = 5; // faces shown before "+N"

// Hours while fresh, then calendar-correct days (Mark, July 23: "flips to
// date"). Shares lib/checkins' ladder so Been, the card and the drawer can't
// disagree — the old 24/48h arithmetic called yesterday evening "today".
function whenLine(ts) {
  return whenAgo(ts);
}
import { supabase } from "../supabaseClient";
import { FriendAvatar } from "./FriendAvatar";
import { MediaViewer } from "./MediaViewer";
import { timeAgoShort, whenAgo, FRESH_MS, nightTense } from "../lib/checkins";
import {
  LOOKS,
  LOOK_INFO,
  normalizeLook,
  cleanLine,
  darkroomStamp,
  darkroomPlaceLine,
  pickPullQuote,
  sheetPick,
  needsLooksSql,
  TAGLINE_MAX,
  CAPTION_MAX,
} from "../lib/looks";
import {
  searchPlaces,
  addGooglePlace,
  createPersonalPlace,
} from "../lib/venueSearch";
import { acceptFriendRequest } from "../lib/friendships";
import {
  fetchCheckinPhotosMany,
  signR2Originals,
  uploadCheckinMedia,
  deleteCheckinPhoto,
  trackUpload,
  getInflightFor,
  subscribeUploads,
  updateUploadPreview,
  updateUploadProgress,
  makeVideoPreviewUrl,
  MAX_PHOTOS_PER_BATCH,
} from "../lib/photos";
import {
  REACTION_SET,
  fetchReactionsMany,
  summarizeReactions,
  toggleReaction,
} from "../lib/reactions";
import { Camera } from "lucide-react";
import { lookParts, DrawnInvite, INVITE_CHOICES } from "./nightLooks";
import { planSkin } from "./PlanSkins";
import { ReactionStrip, socialSkin } from "./CardSocial";
import { sendPush } from "../lib/push";

// (The always-visible ReactionBar of July 24 retired Dec 17: reactions now
// sit in the strip under the title, see CardSocial.js.)

// The check-in's own view — a check-in is a first-class object (owner, moment,
// label, companions, conversation), NOT a shortcut to the venue card. The
// venue name inside taps through to the card when the caller passes
// venueObj + onOpenVenue.
// thread: { activityId, ownerId?, ownerName, ownerProfile?, venueName,
//           label?, venueObj?, timestamp }
export function CheckinThreadSheet({ thread, userId, onClose, showToast, onOpenProfile, onOpenVenue, onCheckIn }) {
  const [comments, setComments] = useState(null); // null = loading
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [withNames, setWithNames] = useState([]); // tagged companions
  // Owner can edit the "what's on" title from the card (past nights included).
  const [labelValue, setLabelValue] = useState(thread.label || "");
  const [labelEdit, setLabelEdit] = useState(false);
  const [labelDraft, setLabelDraft] = useState("");
  const [labelSaving, setLabelSaving] = useState(false);

  const autoLightboxDone = useRef(false);

  useEffect(() => {
    // Re-sync if the same mounted card switches to another check-in.
    setLabelValue(thread.label || "");
    setLabelEdit(false);
    autoLightboxDone.current = false; // new thread → new photo target
  }, [thread.activityId, thread.label]);

  // Self-heal the title: openers don't all carry the label (mount-prop
  // parity strikes again) — the DB is the truth, fetch it once per thread.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("activities")
        .select("label")
        .eq("id", thread.activityId)
        .maybeSingle();
      if (!cancelled && data?.label) setLabelValue(data.label);
    })();
    return () => {
      cancelled = true;
    };
  }, [thread.activityId]);

  async function saveLabel(textArg) {
    if (labelSaving) return false;
    const text = (typeof textArg === "string" ? textArg : labelDraft)
      .trim()
      .slice(0, 80);
    setLabelSaving(true);
    const { error } = await supabase
      .from("activities")
      .update({ label: text || null })
      .eq("id", thread.activityId);
    setLabelSaving(false);
    if (error) {
      console.error("Label update failed:", error);
      showToast?.("Couldn't save that");
      return false;
    }
    setLabelValue(text);
    setLabelEdit(false);
    return true;
  }

  // Owner's from-the-card tagging (Add a night / forgot in the moment).
  const [tagFriends, setTagFriends] = useState(null); // null = not loaded
  const [taggedIds, setTaggedIds] = useState(() => new Set());
  const [tagStatusById, setTagStatusById] = useState({}); // uid → pending|accepted
  // Card views (July 23 redesign): card | comments (expanded) | people.
  // Oct 10 (Mark): an event born with Collect photos ON opens straight
  // onto settings — the link/QR is what the organiser came for; Back
  // reveals the card and teaches where the link lives.
  const [view, setView] = useState(thread.openSettings ? "settings" : "card");
  // (photosExpanded retired Dec 17: every photo shows as you scroll, no
  // "+N more" tile. Images load lazily.)
  const [nightPeople, setNightPeople] = useState([]); // profiles in the night
  const [friendState, setFriendState] = useState({}); // uid → friend|pending|none
  const [leaveArm, setLeaveArm] = useState(false); // two-tap "remove myself"
  const [leaving, setLeaving] = useState(false);

  // Remove yourself from the night: delete YOUR shard (check-in + media +
  // its Been entry) and strip your name off every other shard's with-line.
  // Other people's shards stay untouched; if you were the root, theirs
  // detach into their own nights.
  async function leaveNight() {
    if (leaving) return;
    setLeaving(true);
    try {
      const myShardId = isOwner ? thread.activityId : myActivityId;
      const { error: tagErr } = await supabase
        .from("activity_tags")
        .update({ status: "removed", responded_at: new Date().toISOString() })
        .in("activity_id", clusterIds)
        .eq("tagged_user_id", userId);
      if (tagErr) console.error("Leave: tag removal failed:", tagErr);
      if (myShardId) {
        // Storage first (raw row deletes would orphan the files).
        const mine = photos.filter(
          (p) => p.user_id === userId && p.activity_id === myShardId
        );
        for (const m of mine) {
          try {
            await deleteCheckinPhoto(m);
          } catch {}
        }
        // Joined-through shards detach automatically (joined_from is
        // ON DELETE SET NULL — leave_night.sql). And crucially: an
        // RLS-filtered delete returns SUCCESS WITH ZERO ROWS, so we must
        // count what actually died, not just check for errors.
        const { data: deleted, error: delErr } = await supabase
          .from("activities")
          .delete()
          .eq("id", myShardId)
          .select("id");
        if (delErr) throw delErr;
        if (!deleted || deleted.length === 0) {
          throw new Error("delete removed 0 rows — RLS policy refused it");
        }
      }
      showToast?.("You've left this check-in");
      onClose();
    } catch (e) {
      console.error("Leave night failed:", e);
      showToast?.("Couldn't do that");
    }
    setLeaving(false);
    setLeaveArm(false);
  }
  const [tagQ, setTagQ] = useState("");
  const [tagRefresh, setTagRefresh] = useState(0);
  // Whether the VIEWER already has a recent check-in at this venue —
  // null = still checking (render neither state to avoid a wrong flash).
  // myActivityId = that check-in's id: on a friend's card, YOUR uploads
  // attach to YOUR check-in (photos always live on your own object; the
  // strip below merges both so the card reads as the shared night).
  const [joined, setJoined] = useState(null);
  const [myActivityId, setMyActivityId] = useState(null);
  // Photos (signed web-derivative URLs) + tap-to-enlarge. Owner adds to the
  // thread's check-in ("add last night's photos" path); a joined viewer adds
  // to their own parallel check-in.
  const [photos, setPhotos] = useState([]);
  // Uploader profiles for attribution — the strip is the whole night's
  // media, so every tile/lightbox names its author.
  const [mediaProfiles, setMediaProfiles] = useState({});
  // Lightbox holds the full photo ROW — it's a mini-thread now (photo +
  // its own reactions + its own comments), not just a big image.
  const [lightbox, setLightbox] = useState(null);

  // Deep-link a photo (Activity: "reacted to your PHOTO" / "commented on
  // your PHOTO") — the card opens with that photo's lightbox already up.
  // Lives BELOW the photos/lightbox declarations: referencing them earlier
  // is a TDZ crash at render (the July 23 white screen).
  useEffect(() => {
    if (autoLightboxDone.current || !thread.photoId) return;
    const target = photos.find((p) => p.id === thread.photoId);
    if (target) {
      autoLightboxDone.current = true;
      setLightbox(target);
    }
  }, [photos, thread.photoId]);
  const [photoComments, setPhotoComments] = useState(null); // null = loading
  const [photoBody, setPhotoBody] = useState("");
  const [photoSending, setPhotoSending] = useState(false);
  // SAVE THE ORIGINAL TO THE CAMERA ROLL (Mark, July 31: "I want it to
  // download as an image and save in Photos on iPhone and Android").
  //
  // A Content-Disposition download does NOT do that. On iOS it lands in Files,
  // never Photos; on Android it goes to the Downloads folder. The only web API
  // that reaches the camera roll is the SHARE SHEET with a File attached —
  // navigator.share({ files }) gives iOS "Save Image" and Android "Save to
  // Photos". So: sign → fetch the bytes → wrap in a File → share, with an
  // <a download> fallback for desktop and any browser without file sharing.
  //
  // Two things to know if this misbehaves. (1) iOS requires share() to happen
  // under transient user activation, which survives a short await but can
  // lapse on a big video — hence the fallback on NotAllowedError rather than
  // an error message. (2) A cancelled share sheet throws AbortError; that's
  // the user changing their mind, not a failure, so it stays silent.
  // iOS is the only platform that NEEDS the sheet, so it's the only one that
  // gets it. Android's <a download> writes to Downloads, which the media
  // scanner surfaces in Gallery and Photos — a real one-tap save, no sheet.
  const isIOS =
    typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      // iPadOS 13+ reports as a Mac; the touch points give it away.
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

  // The filename is the sheet's header — the ONE part of that system view we
  // control — so it says what the file is rather than "flanit-74". Also what
  // lands in Files or Downloads, where a row id would be useless.
  function saveFilename(row) {
    const ext = (row.orig_path.split(".").pop() || "jpg").toLowerCase();
    const place = (trail[0]?.name || thread.venueName || "Flanit")
      .replace(/[\\/:*?"<>|]/g, "") // illegal in filenames
      .slice(0, 40);
    const when = new Date(row.created_at || thread.timestamp || Date.now())
      .toLocaleDateString("en-AU", { day: "numeric", month: "short" });
    return `${place} — ${when}.${ext}`;
  }

  const [downloading, setDownloading] = useState(false);
  async function downloadOriginal(row) {
    if (!row?.orig_path || downloading) return;
    setDownloading(true);
    try {
      const filename = saveFilename(row);
      // STORE-AWARE (Aug 30, R2 stage 1): R2-stored originals sign through
      // our API; Supabase rows sign as they always have.
      let signedUrl = null;
      if ((row.orig_store || "sb") === "r2") {
        const urls = await signR2Originals([row.id]);
        signedUrl = urls[row.id] || null;
      } else {
        const { data, error } = await supabase.storage
          .from("checkin-photos")
          .createSignedUrl(row.orig_path, 60);
        if (error || !data?.signedUrl) throw error || new Error("no url");
        signedUrl = data.signedUrl;
      }
      if (!signedUrl) throw new Error("no url");

      const resp = await fetch(signedUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const type = blob.type || (row.kind === "video" ? "video/mp4" : "image/jpeg");
      const file = new File([blob], filename, { type });

      if (isIOS && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          setDownloading(false);
          return;
        } catch (shareErr) {
          if (shareErr?.name === "AbortError") {
            setDownloading(false);
            return; // they closed the sheet — not a failure
          }
          // Activation can lapse on a big file; fall through to a download
          // rather than telling them something broke.
          console.warn("Share failed, falling back to download:", shareErr);
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      if (!isIOS) showToast?.("Saved to your photos");
    } catch (e) {
      console.error("Save original failed:", e);
      showToast?.("Couldn't save that one");
    }
    setDownloading(false);
  }

  // Flip between the night's photos without leaving the lightbox — comments
  // and reactions re-key off lightbox.id automatically.
  const lightboxIdx = lightbox
    ? photos.findIndex((p) => p.id === lightbox.id)
    : -1;
  function stepLightbox(dir) {
    if (lightboxIdx < 0) return;
    const next = photos[lightboxIdx + dir];
    if (next) setLightbox(next);
  }
  // One flat row set for the whole check-in (check-in level + every photo);
  // summarizeReactions() slices per target.
  const [reactions, setReactions] = useState([]);
  const [reacting, setReacting] = useState(false);
  // "See reactions ›" who-list sheet. null = closed. Target: { commentId }
  // for a comment, else { photoId } (null photoId = the check-in itself).
  // Renders above the lightbox.
  const [reactSheet, setReactSheet] = useState(null);
  // Close on thread switch or lightbox flips — the target went stale.
  // (Effect sits BELOW both states it reads — TDZ rule, see 05-log.)
  useEffect(() => {
    setReactSheet(null);
  }, [thread.activityId, lightbox?.id]);

  // Lock the page behind while the card is up — drags on non-scrolling
  // card areas were panning the Activity list underneath (Mark, July 24).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  // In-flight tiles come from the MODULE-LEVEL store (lib/photos), not local
  // state — so closing and reopening the card still shows "Uploading…" for
  // anything mid-flight, and finishing uploads refresh any mounted card.
  const fileInputRef = useRef(null);
  const listRef = useRef(null);
  const isOwner = thread.ownerId === userId;
  const uploadTargetId = isOwner ? thread.activityId : myActivityId;
  // COLLECT LINK (July 24) — one shared, revocable link per check-in that
  // lets ANYONE (no app, no account) drop photos onto this night. Shard
  // rule: the link belongs to YOUR shard (uploadTargetId), so on a shared
  // night each participant manages their own. null = loading, false = none.
  const [collectLink, setCollectLink] = useState(null);
  const [collectBusy, setCollectBusy] = useState(false);
  // QR for the collect link (July 25, Mark) — the in-person door: print it
  // on a table card, stick it on the fridge, hold up your phone. Same lazy
  // `qrcode` import the install page uses, so it costs nothing until a link
  // actually exists.
  const [collectQr, setCollectQr] = useState(null);
  // CHECK-IN SETTINGS (July 25): ONE guest permission on the night's ROOT
  // shard, default ON, enforced in RLS (private_nights.sql). Adding friends
  // and handing out a collect link are the same act — bringing someone in —
  // so they share a switch (Mark's call). Owner opens it from the cog.
  const [nightPerms, setNightPerms] = useState(null); // {rootId, ownerId, canInvite}
  const [permBusy, setPermBusy] = useState(false);
  // NIGHT LOOK (Dec 16, Mark): the host's pick behind the cog, on the ROOT
  // like the other night settings. look null = Plain (today's card).
  const [nightLook, setNightLook] = useState({ look: null, tagline: null });
  // Reactions, comments and the bottom bar wear the look too (Dec 17).
  const social = socialSkin(nightLook.look);
  const [lookBusy, setLookBusy] = useState(false);
  const [taglineDraft, setTaglineDraft] = useState(null); // null = not editing
  const [headlineDraft, setHeadlineDraft] = useState(null); // null = not editing
  // Street address of a personal-place night — RLS returns it only to the
  // guest list, so non-null means this viewer is allowed to see it.
  const [privateAddress, setPrivateAddress] = useState(null);
  const iAmRootOwner = nightPerms?.ownerId === userId;
  // THE INVITE (Dec 22, brief stage 3): the plan's own cover, on the ROOT.
  // Whole and full width at the top of the card, never cropped into a
  // band; it scrolls away with the header. Separate from the look. A card
  // with no invite is exactly today's card.
  // (Dec 24: it can also be one the app draws, see lib/invites.js. The
  // picker is in settings; the host's background photo rides along.)
  const [invite, setInvite] = useState(null); // see fetchInvite | null
  const [inviteFile, setInviteFile] = useState(null); // picked, being fitted
  const [inviteBgFile, setInviteBgFile] = useState(null); // background, being fitted
  const inviteBgInput = useRef(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const inviteInput = useRef(null);
  const inviteRootId = nightPerms?.rootId || null;
  useEffect(() => {
    if (!inviteRootId) return undefined;
    let cancelled = false;
    fetchInvite(inviteRootId).then((inv) => {
      if (!cancelled) setInvite(inv);
    });
    return () => {
      cancelled = true;
    };
  }, [inviteRootId]);
  async function applyInvite(blob) {
    if (inviteBusy || !inviteRootId) return;
    setInviteBusy(true);
    try {
      await saveInvite(userId, inviteRootId, blob);
      setInvite(await fetchInvite(inviteRootId));
      setInviteFile(null);
    } catch (e) {
      console.error("Invite save failed:", e);
      showToast?.(
        needsInviteSql(e)
          ? "Invite designs need the database update first"
          : "Couldn't save the invite design. Try again."
      );
    }
    setInviteBusy(false);
  }
  // Choose one of the app-drawn invites. Separate from the album's look.
  async function pickDrawnInvite(kind) {
    if (inviteBusy || !inviteRootId) return;
    setInviteBusy(true);
    try {
      await saveDrawnInvite(inviteRootId, kind);
      setInvite(await fetchInvite(inviteRootId));
    } catch (e) {
      console.error("Invite pick failed:", e);
      showToast?.(
        needsInviteSql(e)
          ? "Invite designs need the database update first"
          : "Couldn't save the invite design. Try again."
      );
    }
    setInviteBusy(false);
  }
  // The host's own photo behind the drawn invites.
  async function applyInviteBg(blob) {
    if (inviteBusy || !inviteRootId) return;
    setInviteBusy(true);
    try {
      await saveInviteBg(userId, inviteRootId, blob);
      setInvite(await fetchInvite(inviteRootId));
      setInviteBgFile(null);
    } catch (e) {
      console.error("Invite photo save failed:", e);
      showToast?.(
        needsInviteSql(e)
          ? "Invite designs need the database update first"
          : "Couldn't save the photo. Try again."
      );
    }
    setInviteBusy(false);
  }
  async function dropInviteBg() {
    if (inviteBusy || !inviteRootId) return;
    setInviteBusy(true);
    try {
      await removeInviteBg(inviteRootId);
      setInvite(await fetchInvite(inviteRootId));
    } catch (e) {
      console.error("Invite photo remove failed:", e);
      showToast?.("Couldn't remove it. Try again.");
    }
    setInviteBusy(false);
  }
  async function dropInvite() {
    if (inviteBusy || !inviteRootId) return;
    setInviteBusy(true);
    try {
      await removeInvite(inviteRootId);
      setInvite(null);
    } catch (e) {
      console.error("Invite remove failed:", e);
      showToast?.("Couldn't remove it. Try again.");
    }
    setInviteBusy(false);
  }
  const mayInvite = !nightPerms || iAmRootOwner || nightPerms.canInvite;
  const mayShareLink = mayInvite;

  // THE LINK BANNER (Dec 22, brief stage 2; Mark: "I need the share link to
  // be there as well on the card, which they can then dismiss"). The card
  // loads the link too, so a night saved with Collect photos on hands the
  // link over straight away, in any tense. Closed is remembered per card on
  // this device (enough for a first version; the link stays in settings).
  const bannerKey = `flanit_linkbanner_closed_${uploadTargetId || ""}`;
  const [bannerClosed, setBannerClosed] = useState(false);
  useEffect(() => {
    let closed = false;
    try {
      closed = !!uploadTargetId && localStorage.getItem(bannerKey) === "1";
    } catch {}
    setBannerClosed(closed);
  }, [bannerKey, uploadTargetId]);
  function closeBanner() {
    setBannerClosed(true);
    try {
      localStorage.setItem(bannerKey, "1");
    } catch {}
  }

  useEffect(() => {
    if (!["settings", "card", "people"].includes(view) || !uploadTargetId) return;
    let cancelled = false;
    fetchPlanLink(uploadTargetId).then((link) => {
      if (!cancelled) setCollectLink(link);
    });
    return () => {
      cancelled = true;
    };
  }, [view, uploadTargetId]);
  // ONE LINK PER PLAN (Dec 23, stage 5): it can exist just for replies, so
  // "is there a link" and "does it take photos" are two questions.
  const photosLink =
    collectLink && collectLink.collect_photos !== false ? collectLink : null;

  async function collectAction(kind) {
    // kind: "mint" (a photo link) | "invite" (replies only) | "photos"
    // (let the invite link take photos) | "revoke" | "rotate".
    if (collectBusy || !uploadTargetId) return;
    setCollectBusy(true);
    try {
      const takesPhotos = kind === "rotate" ? !!photosLink : kind !== "invite";
      if (kind === "photos") {
        const { error } = await setLinkPhotos(collectLink.id, true);
        if (error) throw error;
        setCollectLink((l) => (l ? { ...l, collect_photos: true } : l));
      } else {
        if ((kind === "revoke" || kind === "rotate") && collectLink) {
          const { data: gone, error } = await supabase
            .from("checkin_collect_links")
            .update({ revoked: true })
            .eq("id", collectLink.id)
            .select("id");
          if (error) throw error;
          // RLS-filtered updates return success with ZERO rows — check.
          if (!gone || gone.length === 0) throw new Error("revoke matched 0 rows");
          setCollectLink(false);
          if (kind === "revoke") showToast?.("Link turned off");
        }
        if (kind !== "revoke") {
          const { link, error } = await mintPlanLink(uploadTargetId, takesPhotos);
          if (error) throw error;
          setCollectLink(link);
          if (kind === "rotate") showToast?.("New link made. The old one is off.");
        }
      }
    } catch (e) {
      console.error("Collect link action failed:", e);
      showToast?.(
        needsLinkSql(e)
          ? "Invite links need the database update first"
          : "Couldn't do that"
      );
    }
    setCollectBusy(false);
  }

  function collectUrl() {
    return collectLink ? `https://flanit.co/c/${collectLink.token}` : "";
  }

  useEffect(() => {
    if (!collectLink?.token) {
      setCollectQr(null);
      return;
    }
    let cancelled = false;
    import("qrcode")
      .then((QR) =>
        (QR.toDataURL || QR.default.toDataURL)(
          `https://flanit.co/c/${collectLink.token}`,
          {
            width: 320,
            margin: 1,
            color: { dark: "#2f3f29", light: "#ffffff" },
          }
        )
      )
      .then((url) => {
        if (!cancelled) setCollectQr(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [collectLink?.token]);

  function copyLink() {
    navigator.clipboard?.writeText(collectUrl());
    showToast?.("Link copied");
  }
  function shareInviteLink() {
    if (!collectLink) return;
    if (navigator.share) {
      navigator
        .share({
          title: "You're invited",
          text: `You're invited to ${thread.label || thread.venueName}`,
          url: collectUrl(),
        })
        .catch(() => {});
    } else copyLink();
  }

  function shareCollectLink() {
    if (!collectLink) return;
    // url as its OWN field (July 25): Messenger and friends were linkifying
    // just the domain out of the text blob and landing people on flanit.co
    // instead of the /c/ page.
    if (navigator.share) {
      navigator
        .share({
          title: "Add your photos",
          text: `Add your photos from ${thread.venueName}`,
          url: collectUrl(),
        })
        .catch(() => {});
    } else {
      navigator.clipboard?.writeText(collectUrl());
      showToast?.("Link copied");
    }
  }
  // THE NIGHT GRAPH (July 23 — Mark: nights are defined by INVITATIONS, not
  // venue coincidence). The card merges shards connected to this one through
  // joined_from edges: walk UP to the night's root, then collect the tree
  // below it. Two groups at the same pub never merge. RLS still trims every
  // row to what the viewer may see.
  const [clusterIds, setClusterIds] = useState([thread.activityId]);
  const clusterKey = clusterIds.join(",");
  // RSVPS (Dec 22, brief stage 4): while a plan is coming up, an invited
  // friend replies ON THE CARD (i'm in / maybe / can't) and can change it;
  // everyone who can see the plan sees the count and first names (the
  // mock-ups' version; tags were already visible to them). People without
  // the app reply from the plan's link (stage 5) and join the same count.
  // The host's "Ask for RSVPs" switch (on the root, default on). Off = no
  // reply buttons, count or replies here; inviting still works.
  const [askRsvps, setAskRsvps] = useState(true);
  const [askBusy, setAskBusy] = useState(false);
  async function toggleAskRsvps() {
    if (askBusy || !iAmRootOwner || !inviteRootId) return;
    const next = !askRsvps;
    setAskBusy(true);
    const { error } = await saveAskRsvps(inviteRootId, next);
    setAskBusy(false);
    if (error) {
      console.error("RSVP switch failed:", error);
      showToast?.(
        needsRsvpSql(error)
          ? "This switch needs the database update first"
          : "Couldn't change that"
      );
      return;
    }
    setAskRsvps(next);
  }
  const [replyTags, setReplyTags] = useState([]);
  const [replyTick, setReplyTick] = useState(0);
  const [addingFriends, setAddingFriends] = useState(false);
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyEdit, setReplyEdit] = useState(false);
  const [replyProfiles, setReplyProfiles] = useState({});
  const [linkReplies, setLinkReplies] = useState([]);
  const planComing = nightTense(thread.timestamp) === "coming_up";
  useEffect(() => {
    if (!planComing) return undefined;
    let cancelled = false;
    (async () => {
      const [tags, byLink] = await Promise.all([
        fetchReplyTags(clusterIds),
        fetchLinkReplies(inviteRootId),
      ]);
      if (cancelled) return;
      setReplyTags(tags);
      setLinkReplies(byLink);
      const ids = Array.from(
        new Set(
          [
            ...tags.map((t) => t.tagged_user_id),
            ...byLink.filter((r) => r.is_member).map((r) => r.user_id),
            nightPerms?.ownerId,
          ].filter(Boolean)
        )
      );
      if (!ids.length) return;
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", ids);
      if (cancelled) return;
      setReplyProfiles(Object.fromEntries((profs || []).map((p) => [p.id, p])));
    })();
    return () => {
      cancelled = true;
    };
    // clusterKey stands in for clusterIds (same ids, stable string).
    // `view` is here so the count catches up after inviting from the
    // people screen.
  }, [planComing, clusterKey, replyTick, nightPerms?.ownerId, inviteRootId, view]);
  // My invite: a tag someone else put on me (never my own join request,
  // never the mirror row). The host's own tag on the root wins.
  const myInviteTag =
    replyTags
      .filter(
        (t) =>
          t.tagged_user_id === userId && t.requested_by !== userId && !t.reciprocal
      )
      .sort(
        (a, b) =>
          (b.activity_id === inviteRootId) - (a.activity_id === inviteRootId)
      )[0] || null;
  const myReply = replyOf(myInviteTag);
  const memberTally = tallyReplies(replyTags, nightPerms?.ownerId);
  const replyTally = withLinkReplies(memberTally, linkReplies);
  const anyInvited =
    replyTally.going.length +
      replyTally.maybe.length +
      replyTally.cant.length +
      replyTally.waiting.length >
    1;
  // Same gate as the people screen's Add friends section.
  const canInviteMore = (isOwner || !!uploadTargetId) && mayInvite;
  // THE GUEST LIST (Dec 23, stage 5): the people screen of a plan that asks
  // for RSVPs. Inviting by link and inviting friends are one job, so the
  // plan's one link lives here, next to the people it brought.
  const guestMode = planComing && askRsvps;
  const mayHoldLink = mayShareLink && !!uploadTargetId;
  const autoLinkFor = useRef(null);
  useEffect(() => {
    // The first look at the list makes the link. One the host turned off
    // never comes back by itself.
    if (view !== "people" || !guestMode || !mayHoldLink || collectLink !== false)
      return undefined;
    if (autoLinkFor.current === uploadTargetId) return undefined;
    autoLinkFor.current = uploadTargetId;
    let cancelled = false;
    (async () => {
      if (await everHadLink(uploadTargetId)) return;
      const { link } = await mintPlanLink(uploadTargetId, false);
      if (!cancelled && link) setCollectLink(link);
    })();
    return () => {
      cancelled = true;
    };
  }, [view, guestMode, mayHoldLink, collectLink, uploadTargetId]);
  async function dropLinkReply(id) {
    const { error } = await removeLinkReply(inviteRootId, id);
    if (error) {
      console.error("Remove link reply failed:", error);
      showToast?.("Couldn't remove them");
      return;
    }
    setLinkReplies((rows) => rows.filter((r) => r.user_id !== id));
  }
  async function sendReply(value) {
    if (replyBusy || !myInviteTag) return;
    if (value === myReply) {
      setReplyEdit(false);
      return;
    }
    setReplyBusy(true);
    let res;
    if (value === "going") {
      const { data: plan } = await supabase
        .from("activities")
        .select("id, user_id, venue_id, label, created_at")
        .eq("id", myInviteTag.activity_id)
        .maybeSingle();
      res = plan
        ? await replyGoing(userId, myInviteTag.id, {
            activityId: plan.id,
            hostId: plan.user_id,
            venueId: plan.venue_id,
            label: plan.label,
            timestamp: plan.created_at,
          })
        : { error: new Error("plan_missing") };
      if (!res.error && plan) {
        sendPush(
          plan.user_id,
          "Someone's in",
          `${thread.label || thread.venueName} just got a yes`
        );
      }
    } else {
      res = await replyNotGoing(userId, myInviteTag.id, myInviteTag.activity_id, value);
    }
    setReplyBusy(false);
    if (res.error) {
      console.error("Reply failed:", res.error);
      showToast?.(
        needsRsvpSql(res.error)
          ? "Maybe needs the database update first"
          : "Couldn't save your reply. Try again."
      );
      return;
    }
    // "I'm in" makes my own copy of the plan, which is what unlocks inviting,
    // adding photos and the cog. Show them now, not on the next open.
    const mineNow = value === "going" ? res.activityId || null : null;
    if (!isOwner) {
      setMyActivityId(mineNow);
      setJoined(!!mineNow);
      setCollectLink(null);
    }
    setReplyEdit(false);
    setReplyTick((n) => n + 1);
    showToast?.(
      value === "going"
        ? "You're in. It's in your Coming up."
        : value === "maybe"
        ? "Marked as maybe"
        : "Marked as can't make it"
    );
  }


  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Walk up joined_from to the root (bounded).
      let rootId = thread.activityId;
      for (let hop = 0; hop < 4; hop++) {
        const { data: row } = await supabase
          .from("activities")
          .select("joined_from")
          .eq("id", rootId)
          .maybeSingle();
        if (row?.joined_from) rootId = row.joined_from;
        else break;
      }
      // Collect the tree below the root (two levels covers real nights).
      const ids = new Set([rootId, thread.activityId]);
      const { data: l1 } = await supabase
        .from("activities")
        .select("id")
        .eq("joined_from", rootId);
      (l1 || []).forEach((r) => ids.add(r.id));
      if (l1 && l1.length > 0) {
        const { data: l2 } = await supabase
          .from("activities")
          .select("id")
          .in("joined_from", l1.map((r) => r.id));
        (l2 || []).forEach((r) => ids.add(r.id));
      }
      if (!cancelled) setClusterIds(Array.from(ids));
    })();
    return () => {
      cancelled = true;
    };
  }, [thread.activityId]);

  // THE TRAIL (July 31) — a night can hop venues, so the header names all of
  // them in the order they happened, not just the root's. Built from the same
  // cluster: every activity in the tree contributes its venue, deduped, so a
  // friend's twin at the same place adds nothing while a genuine second stop
  // does. Empty until it resolves; one venue renders exactly as it always did.
  const [trail, setTrail] = useState([]);
  // When the night's most recent leg happened — the anchor "add a place" uses
  // to decide between "now" and "just after the last stop".
  const [lastLegAt, setLastLegAt] = useState(null);
  useEffect(() => {
    if (clusterIds.length === 0) return;
    let cancelled = false;
    (async () => {
      const { data: acts } = await supabase
        .from("activities")
        .select("venue_id, created_at")
        .in("id", clusterIds)
        .order("created_at", { ascending: true });
      const ordered = (acts || []).filter((a) => a.venue_id);
      if (!cancelled && ordered.length > 0) {
        setLastLegAt(ordered[ordered.length - 1].created_at);
      }
      if (ordered.length === 0) {
        if (!cancelled) setTrail([]);
        return;
      }
      const vids = Array.from(new Set(ordered.map((a) => a.venue_id)));
      const { data: vens } = await supabase
        .from("venues")
        .select("*")
        .in("id", vids);
      if (cancelled) return;
      const byId = new Map((vens || []).map((v) => [v.id, v]));
      const out = [];
      for (const a of ordered) {
        const v = byId.get(a.venue_id);
        if (v && !out.some((x) => x.id === v.id)) out.push(v);
      }
      setTrail(out);
    })();
    return () => {
      cancelled = true;
    };
  }, [clusterKey]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // The cluster walk already put the root first in clusterIds.
      let rootId = thread.activityId;
      for (let hop = 0; hop < 4; hop++) {
        const { data: row } = await supabase
          .from("activities")
          .select("joined_from")
          .eq("id", rootId)
          .maybeSingle();
        if (row?.joined_from) rootId = row.joined_from;
        else break;
      }
      const { data: root } = await supabase
        .from("activities")
        .select("id, user_id, guests_can_invite, is_album, show_live, show_map")
        .eq("id", rootId)
        .maybeSingle();
      // PRIVATE ADDRESS (Aug 30) — the night at a personal place. RLS only
      // returns the row to the guest list, so a plain select IS the gate.
      const { data: priv } = await supabase
        .from("activity_private_place")
        .select("address")
        .eq("activity_id", rootId)
        .maybeSingle();
      if (!cancelled) setPrivateAddress(priv?.address || null);
      // Separate, error-tolerant read: before sql/2026-12-16_night-looks.sql
      // runs the columns don't exist, and the card must still open (Plain).
      const { data: lookRow, error: lookErr } = await supabase
        .from("activities")
        .select("look, tagline")
        .eq("id", rootId)
        .maybeSingle();
      if (!cancelled) {
        setNightLook(
          lookErr || !lookRow
            ? { look: null, tagline: null }
            : {
                look: normalizeLook(lookRow.look),
                tagline: lookRow.tagline || null,
              }
        );
      }
      // Same tolerance: no column yet (sql/2026-12-22_ask-rsvps.sql) = on.
      const { data: askRow } = await supabase
        .from("activities")
        .select("ask_rsvps")
        .eq("id", rootId)
        .maybeSingle();
      if (!cancelled) setAskRsvps(askRow?.ask_rsvps !== false);
      if (!cancelled && root) {
        setNightPerms({
          rootId: root.id,
          ownerId: root.user_id,
          canInvite: root.guests_can_invite !== false,
          // ALBUM lives on the NIGHT (Aug 21, Mark) — the root's flag.
          isAlbum: root.is_album === true,
          showLive: root.show_live === true,
          // Oct 9 doctrine: one Show-on-map switch (live map while on,
          // memory pin after). Default-true column; false = pulled.
          showMap: root.show_map !== false,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [thread.activityId, clusterKey]);

  // NIGHT ALBUM (Aug 21, Mark: "Albums kind of feel like they are their own
  // thing"). Plain check-in = record only (people, comments, no photos).
  // The album is the explicit upgrade: night-level, any participant can
  // create it. Photos already existing = the album already exists in spirit.
  // (No `pending` here — it's declared further down (TDZ), and uploads can
  // only start from album mode anyway, so the flag already covers it.)
  const albumNight =
    (nightPerms?.isAlbum ?? false) || (photos && photos.length > 0);
  // THE NIGHT'S TENSE (Oct 9 doctrine) — derived from the clock, never
  // stored. Drives the card's one variable line, the kicked-on wording,
  // and which settings rows render. Auto-ends at the 4am after the start.
  const tense = nightTense(thread.timestamp);

  // NIGHT RATINGS (Oct 12, stage 3) — memory stars, per person on their
  // own shard; the card wears the night's average. The unrated row also
  // carries the honesty exit: "We didn't end up going" → reschedule
  // (When editor) or Remove (leaveNight — the shard dies, Been stays
  // clean). Requires night_rating.sql.
  const [myRating, setMyRating] = useState(null);
  const [avgRating, setAvgRating] = useState(null);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [didntGo, setDidntGo] = useState(false);
  useEffect(() => {
    setMyRating(null);
    setAvgRating(null);
    setDidntGo(false);
    if (!clusterIds || clusterIds.length === 0) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("activities")
        .select("id, user_id, rating")
        .in("id", clusterIds);
      if (cancelled || !data) return;
      const mine = data.find((r) => r.user_id === userId);
      setMyRating(mine?.rating ?? null);
      const rated = data.filter((r) => r.rating != null);
      if (rated.length > 0) {
        const avg =
          rated.reduce((s, r) => s + r.rating, 0) / rated.length;
        setAvgRating(Math.round(avg * 10) / 10);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clusterKey, uploadTargetId, userId]);
  async function rateNight(n) {
    const myShardId = isOwner ? thread.activityId : myActivityId;
    if (!myShardId || ratingBusy) return;
    setRatingBusy(true);
    const prev = myRating;
    setMyRating(n);
    const { error } = await supabase
      .from("activities")
      .update({ rating: n })
      .eq("id", myShardId);
    setRatingBusy(false);
    if (error) {
      console.error("Rating failed:", error);
      setMyRating(prev);
      showToast?.("Couldn't save that");
    }
  }
  // (createAlbum() retired Oct 9 — the album births silently from the
  // first photo in addPhotos, or from minting the collect link.)

  // THIS NIGHT settings (Oct 9 doctrine): When is editable in every tense
  // (reschedule a plan, backdate a memory) and one Show-on-map switch
  // covers the live map now and the memory pin later. Root-owner writes.
  const [whenEdit, setWhenEdit] = useState(false);
  const [whenDraft, setWhenDraft] = useState("");
  const [whenBusy, setWhenBusy] = useState(false);
  const [mapBusy, setMapBusy] = useState(false);
  function toLocalInput(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
      d.getDate()
    )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  async function saveWhen() {
    if (!nightPerms || whenBusy || !iAmRootOwner || !whenDraft) return;
    const next = new Date(whenDraft);
    if (isNaN(next.getTime())) return;
    setWhenBusy(true);
    const { data: rows, error } = await supabase
      .from("activities")
      .update({ created_at: next.toISOString() })
      .eq("id", nightPerms.rootId)
      .select("id");
    setWhenBusy(false);
    if (error || !rows || rows.length === 0) {
      console.error("When update failed:", error);
      showToast?.("Couldn't change the date");
      return;
    }
    setWhenEdit(false);
    // The open card still shows the old time (thread.timestamp rides the
    // opener's props) — it corrects everywhere on next load.
    showToast?.("Date updated");
  }
  // What the one switch MEANS per tense (Oct 9 field fix: the form writes
  // show_live, so a night created with live OFF was showing the settings
  // switch ON — it was reading show_map's default): live tenses read the
  // broadcast flag, past reads the memory pin.
  const showMapOn =
    tense === "past"
      ? nightPerms?.showMap !== false
      : nightPerms?.showLive === true;
  async function toggleShowMap() {
    if (!nightPerms || mapBusy || !iAmRootOwner) return;
    const next = !showMapOn;
    setMapBusy(true);
    // One user concept, two columns: show_map is the memory pin; show_live
    // keeps meaning "broadcast while fresh" and follows the switch except
    // on past nights (nothing live to broadcast).
    const patch =
      tense === "past" ? { show_map: next } : { show_map: next, show_live: next };
    const { data: rows, error } = await supabase
      .from("activities")
      .update(patch)
      .eq("id", nightPerms.rootId)
      .select("id");
    setMapBusy(false);
    if (error || !rows || rows.length === 0) {
      console.error("Show-on-map toggle failed:", error);
      showToast?.("Couldn't change that");
      return;
    }
    setNightPerms((prev) =>
      prev
        ? { ...prev, showMap: next, ...(tense !== "past" ? { showLive: next } : {}) }
        : prev
    );
  }

  // CAPTIONS (Dec 16): host only, through set_photo_caption (the RPC checks
  // the caller owns the night's root, whoever uploaded the photo).
  async function saveCaption(photo, text) {
    if (!photo || !iAmRootOwner) return false;
    const clean = cleanLine(text, CAPTION_MAX);
    const { data, error } = await supabase.rpc("set_photo_caption", {
      p_photo_id: photo.id,
      p_caption: clean || "",
    });
    if (error) {
      console.error("Caption save failed:", error);
      showToast?.(
        needsLooksSql(error)
          ? "Captions need the database update first"
          : "Couldn't save that caption"
      );
      return false;
    }
    const saved = typeof data === "string" && data ? data : null;
    setPhotos((ps) => ps.map((x) => (x.id === photo.id ? { ...x, caption: saved } : x)));
    setLightbox((l) => (l && l.id === photo.id ? { ...l, caption: saved } : l));
    return true;
  }

  // LOOK + LINE UNDER IT (Dec 16): host only, one update on the root. The
  // card re-skins immediately; on failure it snaps back.
  async function setLook(next) {
    if (!nightPerms || lookBusy || !iAmRootOwner) return;
    const prev = nightLook.look;
    const val = normalizeLook(next);
    if (val === prev) return;
    setLookBusy(true);
    setNightLook((cur) => ({ ...cur, look: val }));
    const { data: rows, error } = await supabase
      .from("activities")
      .update({ look: val })
      .eq("id", nightPerms.rootId)
      .select("id");
    setLookBusy(false);
    if (error || !rows || rows.length === 0) {
      console.error("Look change failed:", error);
      setNightLook((cur) => ({ ...cur, look: prev }));
      showToast?.(
        needsLooksSql(error)
          ? "Looks need the database update first"
          : "Couldn't change the look"
      );
      return;
    }
    showToast?.(val ? `${LOOK_INFO[val].name} on` : "Back to plain");
  }
  async function saveTagline() {
    if (!nightPerms || lookBusy || !iAmRootOwner || taglineDraft === null) return;
    const text = cleanLine(taglineDraft, TAGLINE_MAX);
    if (text === (nightLook.tagline || null)) {
      setTaglineDraft(null);
      return;
    }
    setLookBusy(true);
    const { data: rows, error } = await supabase
      .from("activities")
      .update({ tagline: text })
      .eq("id", nightPerms.rootId)
      .select("id");
    setLookBusy(false);
    if (error || !rows || rows.length === 0) {
      console.error("Tagline save failed:", error);
      showToast?.(
        needsLooksSql(error)
          ? "Looks need the database update first"
          : "Couldn't save that"
      );
      return;
    }
    setNightLook((cur) => ({ ...cur, tagline: text }));
    setTaglineDraft(null);
  }
  async function saveHeadline() {
    if (headlineDraft === null) return;
    const ok = await saveLabel(headlineDraft);
    if (ok) setHeadlineDraft(null);
  }

  async function togglePerm() {
    if (!nightPerms || permBusy || !iAmRootOwner) return;
    const next = !nightPerms.canInvite;
    setPermBusy(true);
    const { data: rows, error } = await supabase
      .from("activities")
      .update({ guests_can_invite: next })
      .eq("id", nightPerms.rootId)
      .select("id");
    setPermBusy(false);
    // RLS-filtered updates return success with ZERO rows — check both.
    if (error || !rows || rows.length === 0) {
      console.error("Permission toggle failed:", error);
      showToast?.("Couldn't change that");
      return;
    }
    setNightPerms((prev) => ({ ...prev, canInvite: next }));
  }

  // Cap applies per check-in — only count photos on the one I'd upload to.
  const myPhotoCount = photos.filter(
    (p) => p.activity_id === uploadTargetId
  ).length;

  // All IDs content could hang off: the cluster plus the viewer's own
  // check-in (which may sit outside a null-venueObj cluster).
  function contentIds() {
    return Array.from(
      new Set([...clusterIds, ...(myActivityId ? [myActivityId] : [])])
    );
  }

  useEffect(() => {
    let cancelled = false;
    fetchCheckinPhotosMany(contentIds()).then((rows) => {
      if (cancelled) return;
      setPhotos(
        rows
          .filter((r) => r.url)
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      );
    });
    return () => {
      cancelled = true;
    };
  }, [clusterKey, myActivityId]);

  useEffect(() => {
    let cancelled = false;
    fetchReactionsMany(contentIds()).then((rows) => {
      if (!cancelled) setReactions(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [clusterKey, myActivityId]);

  async function react(emoji, photo = null, comment = null) {
    if (reacting) return;
    setReacting(true);
    try {
      await toggleReaction({
        activityId: comment
          ? comment.activity_id || thread.activityId
          : photo
          ? photo.activity_id
          : thread.activityId,
        photoId: photo ? photo.id : null,
        commentId: comment ? comment.id : null,
        userId,
        emoji,
      });
      setReactions(await fetchReactionsMany(contentIds()));
      // Push doctrine (July 25, Mark-approved): photo/comment reactions are
      // applause FOR THE AUTHOR — push them alone. A CARD-level reaction has
      // no single author (the card IS the night) — push every participant.
      // Never depends on which shard anchored the view (the old bug).
      if (comment || photo) {
        const target = comment ? comment.user_id : photo.user_id;
        if (target && target !== userId) {
          sendPush(
            target,
            `${emoji} on your ${comment ? "comment" : "photo"}`,
            `Someone reacted ${emoji} at ${thread.venueName}`
          );
        }
      } else {
        const targets =
          nightPeople.length > 0
            ? nightPeople.map((p) => p.id)
            : [thread.ownerId];
        for (const t of new Set(targets)) {
          if (t && t !== userId) {
            sendPush(
              t,
              `${emoji} on the check-in`,
              `Someone reacted ${emoji} at ${thread.venueName}`
            );
          }
        }
      }
    } catch (e) {
      console.error("Reaction failed:", e);
      showToast?.("Couldn't react");
    }
    setReacting(false);
  }

  // Per-comment reactions — miniature of the card doctrine (July 24):
  // chips toggle your reaction, the dashed ⊕ circle opens the six-emoji
  // palette for THAT comment (one at a time), and "N reacted ›" opens the
  // same who-list sheet. Nothing but chips/palette ever reacts.
  const [openReactFor, setOpenReactFor] = useState(null);
  function commentReactionRow(c) {
    const { counts, mine } = summarizeReactions(reactions, userId, null, c.id);
    const entries = Object.entries(counts);
    const total = entries.reduce((s, [, n]) => s + n, 0);
    return (
      <div className="mt-1.5 flex items-center gap-2 flex-wrap">
        {entries.map(([e, n]) => (
          <button
            key={e}
            type="button"
            disabled={reacting}
            onClick={() => react(e, null, c)}
            className={`${social.rChip} ${
              mine === e ? social.rChipMine : social.rChipOther
            }`}
          >
            {e} <span className={social.rCount}>{n}</span>
          </button>
        ))}
        <button
          type="button"
          aria-label={openReactFor === c.id ? "Close" : "Add reaction"}
          onClick={() => setOpenReactFor(openReactFor === c.id ? null : c.id)}
          className={social.rAdd}
        >
          {openReactFor === c.id ? <X size={12} /> : <Plus size={12} />}
        </button>
        {openReactFor === c.id &&
          REACTION_SET.map((e) => (
            <button
              key={`pick_${e}`}
              type="button"
              disabled={reacting}
              onClick={() => {
                react(e, null, c);
                setOpenReactFor(null);
              }}
              className="text-base active:scale-90 transition disabled:opacity-50"
            >
              {e}
            </button>
          ))}
        {total > 0 && (
          <button
            type="button"
            onClick={() => setReactSheet({ photoId: null, commentId: c.id })}
            className={social.rWho}
          >
            {total} reacted ›
          </button>
        )}
      </div>
    );
  }

  // Resolve uploader + reactor profiles for any rows we haven't seen yet
  // (reactors feed the "See reactions" sheet — anyone who can see the card
  // can react, so they're not always in nightPeople).
  useEffect(() => {
    const ids = Array.from(
      new Set([
        ...photos.map((p) => p.user_id),
        ...reactions.map((r) => r.user_id),
      ])
    ).filter((id) => id && !mediaProfiles[id]);
    if (ids.length === 0) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", ids);
      if (!cancelled && data?.length) {
        setMediaProfiles((prev) => ({
          ...prev,
          ...Object.fromEntries(data.map((p) => [p.id, p])),
        }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [photos]);

  // Everyone in the night: shard owners + accepted tags → the avatar row
  // and the people view ("Others in the album" = friend discovery).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [actsRes, tagsRes] = await Promise.all([
        supabase.from("activities").select("user_id").in("id", clusterIds),
        supabase
          .from("activity_tags")
          .select("tagged_user_id")
          .in("activity_id", clusterIds)
          .eq("status", "accepted"),
      ]);
      const ids = new Set([
        ...(actsRes.data || []).map((a) => a.user_id),
        ...(tagsRes.data || []).map((t) => t.tagged_user_id),
      ]);
      if (thread.ownerId) ids.add(thread.ownerId);
      const arr = Array.from(ids);
      if (arr.length === 0) {
        if (!cancelled) setNightPeople([]);
        return;
      }
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", arr);
      if (!cancelled) setNightPeople(profs || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [clusterKey]);

  // Friendship status — powers the Add friend buttons AND the card-view
  // add-host banner, so it loads on OPEN, not when the people view does
  // (July 25: banner showed "Add friend" against a pending incoming
  // request until "View all" was tapped). One cheap query per thread.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const { data: rows } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id, status")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      if (cancelled) return;
      const map = {};
      for (const r of rows || []) {
        const other = r.requester_id === userId ? r.addressee_id : r.requester_id;
        if (r.status === "accepted") map[other] = "friend";
        // Direction matters (July 25, Mark: MB had already REQUESTED — the
        // card offered "Add friend" instead of completing the handshake):
        // they asked → Accept; I asked → Requested.
        else if (r.status === "pending" && !map[other])
          map[other] = r.requester_id === userId ? "pending_out" : "pending_in";
      }
      setFriendState(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, thread.activityId]);

  async function addFriendFromAlbum(otherId) {
    setFriendState((prev) => ({ ...prev, [otherId]: "pending_out" }));
    const { error } = await supabase
      .from("friendships")
      .insert({ requester_id: userId, addressee_id: otherId, status: "pending" });
    if (error && error.code !== "23505") {
      setFriendState((prev) => ({ ...prev, [otherId]: "none" }));
      showToast?.("Couldn't send that");
      return;
    }
    sendPush(
      otherId,
      "New friend request",
      `Someone from ${thread.label || thread.venueName} wants to add you`
    );
  }

  // They already asked — one tap completes the handshake (their request was
  // consent #1, this tap is #2).
  async function acceptFriendFromAlbum(otherId) {
    setFriendState((prev) => ({ ...prev, [otherId]: "friend" }));
    // Row-count check lives in acceptFriendRequest — an RLS-filtered update
    // returns success with ZERO rows, so "no rows" is the real failure.
    const ok = await acceptFriendRequest(userId, otherId);
    if (!ok) {
      setFriendState((prev) => ({ ...prev, [otherId]: "pending_in" }));
      showToast?.("Couldn't accept that");
      return;
    }
    showToast?.("You're friends now");
  }

  // Delete your OWN media (bytes count toward YOUR credit — so you can
  // always take them back). Two-tap: arm, then confirm.
  const [deleteArm, setDeleteArm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function removeMedia() {
    if (!lightbox || deleting) return;
    setDeleting(true);
    try {
      if (lightbox.user_id === userId) {
        // Own media: client-side path (RLS delete_own + own-folder storage).
        await deleteCheckinPhoto(lightbox);
      } else {
        // Guest media on YOUR shard (via_link): the objects live in the
        // guest's uid folder — only the service role can remove them.
        const { data: sess } = await supabase.auth.getSession();
        const resp = await fetch("/api/delete-media", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${sess?.session?.access_token || ""}`,
          },
          body: JSON.stringify({ photoId: lightbox.id }),
        });
        if (!resp.ok) throw new Error(`delete-media ${resp.status}`);
      }
      setPhotos((prev) => prev.filter((p) => p.id !== lightbox.id));
      setLightbox(null);
    } catch (e) {
      console.error("Delete failed:", e);
      showToast?.("Couldn't delete that");
    }
    setDeleting(false);
    setDeleteArm(false);
  }

  // Photo comments load when the lightbox opens (its own little thread).
  useEffect(() => {
    if (!lightbox) return;
    let cancelled = false;
    setPhotoComments(null);
    setPhotoBody("");
    setDeleteArm(false);
    (async () => {
      const { data: rows } = await supabase
        .from("activity_comments")
        .select("id, activity_id, user_id, body, created_at")
        .eq("photo_id", lightbox.id)
        .order("created_at", { ascending: true });
      let profById = {};
      const ids = Array.from(new Set((rows || []).map((r) => r.user_id)));
      if (ids.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", ids);
        profById = Object.fromEntries((profs || []).map((p) => [p.id, p]));
      }
      if (cancelled) return;
      setPhotoComments(
        (rows || []).map((r) => ({ ...r, profile: profById[r.user_id] || null }))
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [lightbox?.id]);

  async function sendPhotoComment() {
    const text = photoBody.trim();
    if (!text || photoSending || !lightbox) return;
    setPhotoSending(true);
    // Photo comments hang off the photo's OWN activity (a joined viewer's
    // photo belongs to their check-in) so visibility follows the uploader.
    const { data: inserted, error } = await supabase
      .from("activity_comments")
      .insert({
        activity_id: lightbox.activity_id,
        photo_id: lightbox.id,
        user_id: userId,
        body: text,
      })
      .select("id, activity_id, user_id, body, created_at")
      .single();
    setPhotoSending(false);
    if (error) {
      console.error("Photo comment failed:", error);
      showToast?.("Couldn't post that");
      return;
    }
    setPhotoBody("");
    const { data: me } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .eq("id", userId)
      .maybeSingle();
    setPhotoComments((prev) => [
      ...(prev || []),
      { ...inserted, profile: me || null },
    ]);
    // Comments are conversation — the whole card hears (July 25 doctrine).
    {
      const body = `${(me?.display_name || "Someone").split(" ")[0]}: ${text.slice(0, 80)}`;
      const targets = new Set(
        nightPeople.length > 0
          ? nightPeople.map((p) => p.id)
          : [lightbox.user_id]
      );
      targets.add(lightbox.user_id); // photo owner always included
      for (const t of targets) {
        if (t && t !== userId) {
          sendPush(t, "New comment on a photo", body, `/?night=${thread.activityId}`, {
            kind: "comment",
            data: { activityId: thread.activityId },
          });
        }
      }
    }
  }

  const pending = getInflightFor(
    Array.from(new Set([...clusterIds, ...(myActivityId ? [myActivityId] : []), thread.activityId]))
  );

  // Any upload starting/finishing anywhere re-renders this card and, on
  // finishes, re-pulls the strip — covers cards remounted mid-upload.
  useEffect(() => {
    let cancelled = false;
    const unsub = subscribeUploads(async () => {
      if (cancelled) return;
      const rows = await fetchCheckinPhotosMany(contentIds());
      if (!cancelled) {
        setPhotos(
          rows
            .filter((r) => r.url)
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        );
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [clusterKey, myActivityId]);

  // Fire-and-forget: tiles appear instantly, bytes move in the background
  // (a 50MB video on a phone uplink takes what it takes — the card just
  // shouldn't make you watch). The store keeps tiles alive across close/reopen.
  function addPhotos(fileList) {
    if (!uploadTargetId) return;
    // FIRST PHOTO BIRTHS THE ALBUM (Oct 9 doctrine) — silent, no toast, no
    // modal: the photos arriving ARE the announcement. Fire-and-forget; the
    // flag flip also unlocks the collect link in settings.
    if (!albumNight) {
      supabase
        .rpc("create_night_album", { p_activity_id: thread.activityId })
        .then(({ error }) => {
          if (!error)
            setNightPerms((prev) =>
              prev ? { ...prev, isAlbum: true } : prev
            );
        });
    }
    const files = Array.from(fileList || []).slice(0, MAX_PHOTOS_PER_BATCH);
    const promises = [];
    for (const file of files) {
      const key = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const isVideo = (file.type || "").startsWith("video/");
      const preview = isVideo ? null : URL.createObjectURL(file);
      const promise = uploadCheckinMedia(userId, uploadTargetId, file, (pct) =>
        updateUploadProgress(key, pct)
      ).catch((e) => {
        console.error("Media upload failed:", e);
        showToast?.(
          e?.code === "too_big"
            ? "Videos can be up to 50MB"
            : "Couldn't upload that"
        );
        return null; // count only landed uploads for the push
      });
      promises.push(promise);
      trackUpload({ key, activityId: uploadTargetId, isVideo, preview }, promise);
      if (isVideo) {
        // Frame grab lands in ~a second — long before the bytes do.
        makeVideoPreviewUrl(file)
          .then((url) => updateUploadPreview(key, url))
          .catch(() => {});
      }
    }
    // Tell the night (July 25 — in-app adds were silent while via-link
    // uploads pushed): once the batch lands, everyone else on the night
    // hears about it.
    if (promises.length > 0 && nightPeople.length > 1) {
      Promise.all(promises).then((rows) => {
        const landed = rows.filter(Boolean).length;
        if (landed === 0) return;
        const meProfile = nightPeople.find((p) => p.id === userId);
        const nm = meProfile?.display_name || "Someone";
        const body = `${nm} added ${landed} ${
          landed === 1 ? "photo" : "photos"
        } at ${thread.venueName}`;
        for (const p of nightPeople) {
          if (p.id !== userId)
            sendPush(p.id, "📸 New photos", body, `/?night=${thread.activityId}`, {
              kind: "photos",
              data: { activityId: thread.activityId },
            });
        }
      });
    }
  }

  // Age clamped to past-only (Oct 16): a future plan's negative age passed
  // the freshness window, offering "I'm here too" on a night not happening.
  const threadAgeMs = Date.now() - new Date(thread.timestamp).getTime();
  const joinEligible =
    !!onCheckIn &&
    !!thread.venueObj &&
    thread.ownerId !== userId &&
    threadAgeMs >= 0 &&
    threadAgeMs < FRESH_MS;

  // "Am I part of this NIGHT?" — edge-based (July 23): my shard is whichever
  // check-in of MINE sits in this night's graph. An independent check-in at
  // the same venue is a different night and grants nothing here.
  useEffect(() => {
    if (isOwner || !userId) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("activities")
        .select("id")
        .in("id", clusterIds)
        .eq("user_id", userId)
        .limit(1);
      if (cancelled) return;
      setMyActivityId(data?.[0]?.id ?? null);
      setJoined((data || []).length > 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOwner, userId, clusterKey]);

  // "with JD and Bianca" — tags on this check-in (pending + accepted render;
  // removed never does). taggedIds feeds the owner's add-friends picker.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: rawTags } = await supabase
        .from("activity_tags")
        .select("tagged_user_id, status, requested_by")
        .in(
          "activity_id",
          Array.from(
            new Set([thread.activityId, uploadTargetId].filter(Boolean))
          )
        )
        .neq("status", "removed");
      // Pending SELF-requests (joiner asking on) render nowhere until the
      // owner accepts — their card, their consent.
      const tags = (rawTags || []).filter(
        (t) => !(t.status === "pending" && t.requested_by === t.tagged_user_id)
      );
      const statusById = Object.fromEntries(
        (tags || []).map((t) => [t.tagged_user_id, t.status])
      );
      const ids = Object.keys(statusById);
      if (!cancelled) {
        setTaggedIds(new Set(ids));
        setTagStatusById(statusById);
      }
      if (ids.length === 0) {
        if (!cancelled) setWithNames([]);
        return;
      }
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", ids);
      if (cancelled) return;
      setWithNames(
        (profs || [])
          .map((p) => ({
            name: (p.display_name || "").split(" ")[0],
            pending: statusById[p.id] === "pending",
          }))
          .filter((w) => w.name)
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [thread.activityId, uploadTargetId, tagRefresh]);

  // ADD A PLACE (July 31) — "we went somewhere else". Creates a check-in at the
  // new venue owned by WHOEVER TAPS, chained to this night through joined_from,
  // so the cluster merge folds it into this card and the leg lands in that
  // person's Been and on their map. Any participant may do it — they were
  // there, and adding a place isn't an invitation, so guests_can_invite (which
  // governs bringing PEOPLE in) deliberately doesn't gate it.
  const [placeQ, setPlaceQ] = useState("");
  const [placeResults, setPlaceResults] = useState([]);
  const [placeGoogle, setPlaceGoogle] = useState([]);
  const [placeBusy, setPlaceBusy] = useState(null); // place_id | "saving"
  const [placeBlurred, setPlaceBlurred] = useState(false);

  useEffect(() => {
    if (view !== "place") return;
    const q = placeQ.trim();
    if (q.length < 2) {
      setPlaceResults([]);
      setPlaceGoogle([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      const { venues, google } = await searchPlaces(q, userId);
      if (cancelled) return;
      setPlaceResults(venues);
      setPlaceGoogle(google);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [placeQ, view]);

  async function addPlace(venue) {
    if (!venue || !userId || placeBusy === "saving") return;
    setPlaceBusy("saving");
    // Anchor the leg to the NIGHT, not to the tap. Adding it live (you're at
    // the next bar) means `now` is right; adding it the morning after would
    // otherwise stamp the leg ~14h adrift, breaking the trail order and making
    // the card say "yesterday" and "14h ago" about one evening. Beyond a 12h
    // reach we place it just after the last known leg instead.
    const base = new Date(lastLegAt || thread.timestamp || Date.now()).getTime();
    const within12h = Math.abs(Date.now() - base) < 12 * 60 * 60 * 1000;
    const ts = within12h ? new Date() : new Date(base + 60 * 60 * 1000);
    const rootId = nightPerms?.rootId || clusterIds[0] || thread.activityId;
    const { data: inserted, error } = await supabase
      .from("activities")
      .insert({
        user_id: userId,
        kind: "checkin",
        venue_id: venue.id,
        joined_from: rootId,
        created_at: ts.toISOString(),
      })
      .select("id")
      .single();
    setPlaceBusy(null);
    if (error || !inserted) {
      console.error("Add place failed:", error);
      showToast?.("Couldn't add that place");
      return;
    }
    setPlaceQ("");
    setPlaceResults([]);
    setPlaceGoogle([]);
    setView("card");
    // Pull the new leg into the cluster so the trail and album update now.
    setClusterIds((prev) =>
      prev.includes(inserted.id) ? prev : [...prev, inserted.id]
    );
    // The card's content belongs to the whole card (the July 25 doctrine) — a
    // new venue changes the night's header for everyone on it, so everyone
    // hears. Note this can reach someone who went home before the last stop:
    // by "one night, one guest list" they're still on the card, which is the
    // same reason they can see its photos.
    const myName = nightPeople.find((p) => p.id === userId)?.display_name;
    for (const p of nightPeople || []) {
      if (p.id === userId) continue;
      sendPush(
        p.id,
        "The night moved on 🍸",
        `${myName || "Someone"} added ${venue.name}`,
        "/"
      );
    }
    showToast?.(`Added ${venue.name} to this night`);
  }

  // Owner can tag friends FROM the card — serves "+ Add a night" and any
  // check-in where tagging was skipped in the moment. Same consent flow:
  // the friend gets the nudge; accepting creates THEIR twin for that night,
  // which the cluster merge folds back into this very card.
  // Loader only (Oct 9: the separate "add" view retired — the combined
  // people screen renders these rows under the night's list).
  async function loadTagFriends() {
    if (tagFriends !== null) return;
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
      setTagFriends([]);
      return;
    }
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", ids)
      .order("display_name", { ascending: true });
    setTagFriends(profs || []);
  }

  async function toggleTag(friendId) {
    // Tags land on MY shard (July 25): activity_tags RLS is "tag into your
    // OWN check-in", so a participant tagging the anchor shard was always
    // rejected. Tagging my own shard invites my friend into the NIGHT —
    // they accept, their twin joins the graph, they appear on this card.
    const tagTarget = uploadTargetId || thread.activityId;
    const isTagged = taggedIds.has(friendId);
    setTaggedIds((prev) => {
      const next = new Set(prev);
      if (isTagged) next.delete(friendId);
      else next.add(friendId);
      return next;
    });
    if (isTagged) {
      await supabase
        .from("activity_tags")
        .delete()
        .eq("activity_id", tagTarget)
        .eq("tagged_user_id", friendId);
    } else {
      const { error } = await supabase
        .from("activity_tags")
        .insert({ activity_id: tagTarget, tagged_user_id: friendId });
      if (error && error.code === "23505") {
        // They already self-requested (joined) — your tag is the second
        // consent. Complete it, no nudges either way.
        await supabase
          .from("activity_tags")
          .update({ status: "accepted", responded_at: new Date().toISOString() })
          .eq("activity_id", tagTarget)
          .eq("tagged_user_id", friendId);
        sendPush(friendId, "You're on the check-in 🎉", `Added at ${thread.venueName}`);
      } else if (error) {
        console.error("Tag failed:", error);
        setTaggedIds((prev) => {
          const next = new Set(prev);
          next.delete(friendId);
          return next;
        });
      } else {
        sendPush(
          friendId,
          planComing ? "You're invited" : "You've been checked in",
          planComing
            ? `${thread.label || thread.venueName}. Tap to reply.`
            : `${thread.label || thread.venueName}. Accept to add it to your Been list.`
        );
      }
    }
    setTagRefresh((n) => n + 1); // re-derive the "with" line
    setReplyTick((n) => n + 1); // and the guest list
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: rows } = await supabase
        .from("activity_comments")
        .select("id, activity_id, user_id, body, created_at")
        .in("activity_id", contentIds()) // the shared night, not one twin
        .is("photo_id", null) // photo comments live in their lightbox thread
        .order("created_at", { ascending: true });
      let profById = {};
      const ids = Array.from(new Set((rows || []).map((r) => r.user_id)));
      if (ids.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", ids);
        profById = Object.fromEntries((profs || []).map((p) => [p.id, p]));
      }
      if (cancelled) return;
      setComments(
        (rows || []).map((r) => ({ ...r, profile: profById[r.user_id] || null }))
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [clusterKey, myActivityId]);

  useEffect(() => {
    // Keep the newest comment in view as the list grows — but only in the
    // expanded comments view. listRef now scrolls the WHOLE card body
    // (July 24), so auto-scrolling in card view would leap past the grid.
    if (view !== "comments") return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [comments, view]);

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    const { data: inserted, error } = await supabase
      .from("activity_comments")
      .insert({ activity_id: thread.activityId, user_id: userId, body: text })
      .select("id, activity_id, user_id, body, created_at")
      .single();
    setSending(false);
    if (error) {
      console.error("Comment failed:", error);
      showToast?.("Couldn't post that");
      return;
    }
    setBody("");
    // Own profile for the optimistic append — display data only.
    const { data: me } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .eq("id", userId)
      .maybeSingle();
    setComments((prev) => [...(prev || []), { ...inserted, profile: me || null }]);
    // Comments are conversation — the whole card hears (July 25 doctrine).
    {
      const body = `${(me?.display_name || "Someone").split(" ")[0]}: ${text.slice(0, 80)}`;
      const targets = new Set(
        nightPeople.length > 0
          ? nightPeople.map((p) => p.id)
          : [thread.ownerId]
      );
      targets.add(thread.ownerId);
      for (const t of targets) {
        if (t && t !== userId) {
          sendPush(t, "New comment", body, `/?night=${thread.activityId}`, {
            kind: "comment",
            data: { activityId: thread.activityId },
          });
        }
      }
    }
  }

  // DARKROOM (Dec 16, Mark): the night's look. The shell + header wear it in
  // EVERY view, so picking it behind the cog shows at once (Mark, Dec 16:
  // "when I select it the album doesn't apply", because settings used to stay
  // all-white until Back). Settings / people / place bodies sit on a white
  // panel: they're tools. Declared here, after photos / pending / trail /
  // nightPeople (TDZ).
  // LOOKS ARE PLUGGABLE (Dec 17): the parts for the night's look come from
  // components/nightLooks.js. null = Plain, today's card, untouched.
  const lookSkin = lookParts(nightLook.look);
  const lookOn = !!lookSkin;
  // The plan's own boxes (reply box, link banner, guest list) in the look.
  const ps = planSkin(nightLook.look);
  // A look with a strip or border keeps shared boxes and screens clear of it
  // (boxMargin / screenPad in nightLooks.js).
  const blockMargin = lookSkin?.boxMargin || "mx-3";
  const screenPad = lookSkin?.screenPad || "px-5";
  const drStamp = darkroomStamp(tense, thread.timestamp);
  const drPlaces =
    trail.length > 1 ? trail.map((v) => v.name) : [thread.venueName];
  const drPlaceLine = darkroomPlaceLine(drPlaces, tense, thread.timestamp);
  const drOthers = Math.max(0, nightPeople.length - 1);
  const drOwnerUp = String(thread.ownerName || "").toUpperCase();
  const drKicker =
    tense !== "now"
      ? null
      : thread.ownerName === "You"
      ? drOthers
        ? `YOU + ${drOthers} ARE AT`
        : "YOU'RE AT"
      : drOthers
      ? `${drOwnerUp} + ${drOthers} ARE AT`
      : `${drOwnerUp} IS AT`;
  // The line under the headline: the host's, else the first comment (the
  // album cover line rule, Aug 21), else nothing.
  const drLine =
    nightLook.tagline ||
    (comments && comments.length > 0 && comments[0].body
      ? comments[0].body
      : null);
  // Places without the "SINCE" tail, for looks that set the time apart.
  const lookPlaces = darkroomPlaceLine(drPlaces, "past", thread.timestamp);
  // The first photo leads the card when the look has a cover (Magazine).
  const lookCover = !!lookSkin?.Cover && photos.length > 0;
  // PULL QUOTE (Magazine, Dec 17): picks itself, see pickPullQuote. Never
  // the comment already standing in as the line under the headline.
  const lookQuoteRow = lookSkin?.wantsQuote
    ? pickPullQuote(
        comments,
        reactions,
        !nightLook.tagline && comments && comments[0] ? comments[0].id : null
      )
    : null;
  const lookQuote = lookQuoteRow
    ? {
        text: String(lookQuoteRow.body).replace(/\s+/g, " ").trim(),
        who: (lookQuoteRow.profile?.display_name || "Someone").split(" ")[0],
      }
    : null;

  // The card's header (title, place, people, cog). A function so the card
  // view can put it inside the scroller and other views above theirs.
  // What a drawn invite is told about the plan (it stores nothing).
  const invitePlan = {
    name: labelValue,
    places: drPlaces,
    ts: thread.timestamp,
    host:
      nightPeople.find((p) => p.id === nightPerms?.ownerId)?.display_name ||
      replyProfiles[nightPerms?.ownerId]?.display_name ||
      (thread.ownerName !== "You" ? thread.ownerName : ""),
  };

  function renderHeader(withCover = false) {
    // In the card view a look with a cover (Magazine) puts the first photo
    // on top, wearing the headline; the block under it keeps the people,
    // the links and the title editor.
    const cover = withCover && lookCover;
    const mastProps = lookSkin
      ? {
          tense,
          ts: thread.timestamp,
          kicker: drKicker,
          stamp: drStamp,
          title: labelValue || thread.venueName,
          canEdit: isOwner,
          onEdit: () => {
            setLabelDraft(labelValue);
            setLabelEdit((v) => !v);
          },
          placeLine: drPlaceLine,
          places: lookPlaces,
          onOpenPlace:
            trail.length <= 1 &&
            thread.venueObj &&
            onOpenVenue &&
            thread.venueObj.source !== "personal"
              ? () => onOpenVenue(thread.venueObj)
              : null,
          line: drLine,
          rating: avgRating != null && tense === "past" ? avgRating : null,
        }
      : null;
    return (
          <>
            {withCover && invite?.shown &&
              (invite.drawn ? (
                <DrawnInvite
                  kind={invite.kind}
                  plan={invitePlan}
                  photo={invite.bgUrl}
                  onLook={nightLook.look}
                />
              ) : (
                // The host's own design, whole, at the shape it was saved
                // (5 x 7; the first two days' were 4:5).
                <img
                  src={invite.url}
                  alt="The invite design"
                  className="block w-full bg-[#1a3025]/5"
                />
              ))}
            {cover && (
              <lookSkin.Cover
                {...mastProps}
                photo={photos[0]}
                credit={
                  (mediaProfiles[photos[0].user_id]?.display_name || "").split(" ")[0]
                }
                onOpen={() => setLightbox(photos[0])}
              />
            )}
            <div
              className={
                lookSkin
                  ? (cover && lookSkin.headerUnderCover) || lookSkin.header
                  : "px-5 pt-3 pb-2.5 border-b border-neutral-100"
              }
            >
              <div className="flex items-start justify-between">
                <div className="min-w-0 flex-1">
                  {/* THE LOOK'S HEADER (Darkroom Dec 16, Magazine Dec 17):
                      the headline is the same title (the owner taps it to
                      edit), then the place line and the line under it
                      (host's tagline, else the first comment). */}
                  {lookSkin && !cover && <lookSkin.Masthead {...mastProps} />}
                  {/* Title as the headline (Mark's mock): the label leads; a
                      bare card shows the owner's tiny "add a title" instead. */}
                  {!lookOn && (labelValue ? (
                    <button
                      type="button"
                      disabled={!isOwner}
                      onClick={() => {
                        setLabelDraft(labelValue);
                        setLabelEdit((v) => !v);
                      }}
                      className="block w-full text-left text-lg font-semibold tracking-tight leading-snug truncate"
                    >
                      {labelValue}
                      {/* The night's AVERAGE rides the title (Oct 12 — each
                          avatar's own stars come with the public-face pass). */}
                      {avgRating != null && tense === "past" && (
                        <span className="ml-1.5 text-sm font-semibold text-[#f4a820]">
                          ★ {avgRating}
                        </span>
                      )}
                    </button>
                  ) : avgRating != null && tense === "past" ? (
                    <span className="text-sm font-semibold text-[#f4a820]">
                      ★ {avgRating}
                    </span>
                  ) : null)}
                  {/* "add a title" RESTORED as a quiet link (Oct 10, Mark: "if
                      you don't initially add a title there is no way to do
                      that again later") — owner-only, neutral, one line. The
                      Aug 21 removal assumed the form always asked; it does,
                      but skipping it left no second chance. */}
                  {!lookOn && !labelValue && isOwner && !labelEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setLabelDraft("");
                        setLabelEdit(true);
                      }}
                      className="block text-[11px] font-medium text-neutral-400"
                    >
                      + add a title
                    </button>
                  )}
                  {/* Title editor lives in the TITLE's slot (Mark: not under the
                      names/venue). */}
                  {labelEdit && isOwner && (
                    <div className="mb-1 mt-0.5 flex items-center gap-2 rounded-full border border-neutral-200 pl-3 pr-1 py-1">
                      <input
                        value={labelDraft}
                        onChange={(e) => setLabelDraft(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveLabel()}
                        placeholder="What was on?"
                        maxLength={80}
                        autoFocus
                        className="flex-1 min-w-0 bg-transparent text-base focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Save title"
                        disabled={labelSaving}
                        onClick={saveLabel}
                        className="w-7 h-7 shrink-0 rounded-full bg-[#455d3b] text-white flex items-center justify-center text-xs disabled:opacity-50 active:scale-95 transition"
                      >
                        ✓
                      </button>
                    </div>
                  )}
                  {!lookOn && (
                  <p className="text-sm font-semibold">
                    {thread.ownerName} at{" "}
                    {trail.length > 1 ? (
                      trail.map((v, i) => (
                        <span key={v.id}>
                          {i > 0 && (
                            <span className="font-normal text-neutral-400"> → </span>
                          )}
                          {/* Personal places have no address or coords, so there's
                              no venue card worth opening — plain text. */}
                          {onOpenVenue && v.source !== "personal" ? (
                            <button
                              type="button"
                              onClick={() => onOpenVenue(v)}
                              className="underline decoration-[#455d3b]/40 underline-offset-2"
                            >
                              {v.name}
                            </button>
                          ) : (
                            v.name
                          )}
                        </span>
                      ))
                    ) : thread.venueObj &&
                      onOpenVenue &&
                      thread.venueObj.source !== "personal" ? (
                      <button
                        type="button"
                        onClick={() => onOpenVenue(thread.venueObj)}
                        className="underline decoration-[#455d3b]/40 underline-offset-2"
                      >
                        {thread.venueName}
                      </button>
                    ) : (
                      thread.venueName
                    )}
                  </p>
                  )}
                  {/* Personal-place address — only ever fetched for the guest
                      list (RLS), so rendering it here is already gated. */}
                  {privateAddress && (
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      📍 {privateAddress}
                      <span className="text-neutral-400"> · guest list only</span>
                    </p>
                  )}
                  {/* Sits under the trail, not in the crowded avatar row — it's
                      about places, and that's where the places are. Any
                      participant, per the rule that adding a place isn't an
                      invitation. */}
                  {/* Oct 9 doctrine: the kicked-on link is the location
                      TIMELINE, worded by tense — one row on every card. */}
                  {(isOwner || uploadTargetId) && (
                    <button
                      type="button"
                      onClick={() => setView("place")}
                      className="mt-0.5 text-[11px] font-medium text-[#455d3b]"
                    >
                      {tense === "now"
                        ? "+ kicked on somewhere?"
                        : tense === "coming_up"
                        ? "+ add another stop"
                        : "+ we went somewhere else"}
                    </button>
                  )}
                </div>
                {/* Keeps the title clear of the floating Close (below). */}
                <span className="w-8 h-8 shrink-0" aria-hidden="true" />
              </div>
              {/* Avatar row spans the FULL header width so "add more" sits flush
                  with the card's right edge (Mark's alignment note). */}
              <div>
                  {/* Avatar row — the night's people; +N overflows to View all. */}
                  {nightPeople.length > 0 && (
                    <div className="mt-1.5 flex items-center gap-1">
                      {nightPeople.slice(0, AVATAR_CAP).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onOpenProfile?.(p.id)}
                          className="active:scale-95 transition"
                        >
                          <FriendAvatar profile={p} small />
                        </button>
                      ))}
                      {nightPeople.length > AVATAR_CAP && (
                        <button
                          type="button"
                          onClick={() => {
                            loadTagFriends();
                            setView("people");
                          }}
                          className="ml-0.5 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#edf2eb] px-1.5 text-[11px] font-medium text-[#455d3b]"
                        >
                          +{nightPeople.length - AVATAR_CAP}
                        </button>
                      )}
                      {/* Oct 9 doctrine: "add more" pill retired — View all
                          became "View / add", ONE people screen that both
                          lists the night and adds friends to it. */}
                      <button
                        type="button"
                        onClick={() => {
                          if (view === "people") {
                            setView("card");
                          } else {
                            loadTagFriends();
                            setView("people");
                          }
                        }}
                        className="ml-1 text-[11px] font-medium text-[#455d3b]"
                      >
                        View / add
                      </button>
                      {(isOwner || uploadTargetId) && (
                        <button
                          type="button"
                          aria-label="Check-in settings"
                          onClick={() => setView("settings")}
                          className="ml-auto mr-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 active:scale-95 transition"
                        >
                          <Settings size={13} />
                        </button>
                      )}
                    </div>
                  )}
                  {/* THE ONE VARIABLE LINE (Oct 9 doctrine) — the only part of
                      the card that changes with tense. */}
                  <p className="text-[11px] text-neutral-500">
                    {tense === "now" ? (
                      <>
                        <span className="font-medium text-[#455d3b]">
                          ● happening now
                        </span>
                        {/* Explicit either way (Mark, Oct 9 field pass: the
                            silent-when-off version read as a bug). Live
                            broadcast = show_live, the form's toggle. */}
                        {nightPerms?.showLive
                          ? " · on the live map"
                          : " · not on the live map"}
                      </>
                    ) : tense === "coming_up" ? (
                      <>
                        {/* ABSOLUTE date + time on future nights (Oct 15, Mark:
                            "not in 2 days, date and time") — a plan is an
                            appointment, not a countdown. */}
                        🗓{" "}
                        {new Date(thread.timestamp).toLocaleString("en-AU", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                        {nightPerms?.showLive
                          ? " · on the live map when it starts"
                          : " · not on the live map"}
                      </>
                    ) : (
                      <>
                        {whenLine(thread.timestamp)}
                        {nightPerms?.showMap !== false
                          ? " · on your map"
                          : " · not on your map"}
                      </>
                    )}{" "}
                    · only{" "}
                    {thread.ownerName === "You"
                      ? "your"
                      : `${thread.ownerName}'s`}{" "}
                    friends see this
                  </p>
                  {/* THE ADDRESS, every tense (Oct 15, Mark — first asked for
                      future cards, then "why is it not showing on this one?" on
                      a live card). Venue address only: an event's private place
                      already renders its own gated 📍 line above. */}
                  {thread.venueObj?.address && (
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      📍 {thread.venueObj.address}
                    </p>
                  )}
                  {/* COVER LINE (Aug 21, Mark): in album mode, the night's first
                      comment doubles as the album's cover copy — the words that
                      were said become the caption of the memory. */}
                  {!lookOn && albumNight && comments && comments.length > 0 && comments[0].body && (
                    <p className="mt-1 text-xs italic text-neutral-600 truncate">
                      “{comments[0].body}”
                    </p>
                  )}
              </div>
            </div>
          </>
    );
  }

  // PORTAL to body: rendered inside a parent overlay (e.g. Been at z-2500)
  // this card's z-3600 would only count within that parent's stacking
  // context — root-level chrome like the +FAB (z-3060) would draw over it.
  return createPortal(
    <div className="fixed inset-0 z-[3600]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/30"
      />
      {/* Floating card, same geometry as the venue card — a check-in is a
          first-class object and its view should carry itself like one. */}
      <div
        className={`absolute left-0 right-0 mx-auto max-w-sm flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
          lookSkin ? lookSkin.shell : "bg-white border-neutral-100"
        }`}
        style={{
          width: "calc(100% - 1.5rem)",
          // ALBUM nights keep the venue-card FIXED, bottom-anchored height.
          // PLAIN check-ins in the CARD view are a RECEIPT (Aug 21, Mark's
          // pick): content-height, CENTERED (bottom-anchoring made a short
          // card read as an off-centre half-sheet). Drill-in views (add
          // people, settings) snap to the full fixed height so the card
          // doesn't stretch and shrink as you navigate (Mark's note 2).
          ...(!albumNight && view === "card"
            ? {
                top: "50%",
                transform: "translateY(-50%)",
                maxHeight: "calc(100% - 100px)",
              }
            : { bottom: 80, height: "calc(100% - 100px)" }),
        }}
      >
        {/* DARKROOM shell (Dec 16): the red binder strip. (The photo-lab
            envelope for a past night with no photos was retired Dec 17,
            Mark: "make it just a slim version of when photos are added".) */}
        {lookSkin?.Shell && (
          <lookSkin.Shell cover={view === "card" && lookCover} />
        )}
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-5 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-neutral-500 shadow-sm hover:bg-neutral-100"
        >
          <X size={16} />
        </button>
        {/* HEADER. In the card view it lives INSIDE the one scroller so it
            scrolls away with the photos (Dec 17, Mark: "when I scroll
            nothing at the top moves, it would be a little frustrating when
            there are lots of images"). Tool views and the comments chat
            keep it pinned. The Close button floats so it never scrolls. */}
        {view !== "card" && renderHeader()}

        {/* (Oct 9 doctrine: the separate add-people view retired — its rows
            render inside the combined View / add people screen below.) */}
        {/* ADD A PLACE — same search as the add-a-night form (lib/venueSearch),
            so anywhere Google knows counts, not just venues already on Flanit. */}
        {view === "place" && (isOwner || uploadTargetId) && (
          <div
            className={`flex-1 overflow-y-auto overscroll-contain ${screenPad} py-4 ${
              lookOn ? "bg-white" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => setView("card")}
              className="mb-3 text-xs font-medium text-[#455d3b]"
            >
              ‹ Back
            </button>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
              Where else did the night go?
            </p>
            <input
              value={placeQ}
              onChange={(e) => {
                setPlaceQ(e.target.value);
                setPlaceBlurred(false);
              }}
              onBlur={() => setPlaceBlurred(true)}
              placeholder="Search for the place, or type your own"
              className="w-full rounded-full border border-neutral-200 px-4 py-2.5 text-base focus:outline-none focus:border-[#455d3b]"
            />
            <div className="mt-2 space-y-1">
              {placeResults.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={placeBusy === "saving"}
                  onClick={() => addPlace(v)}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-neutral-50 active:scale-[0.99] transition disabled:opacity-50"
                >
                  <span className="flex-1 min-w-0 truncate text-sm text-neutral-800">
                    {v.name}
                  </span>
                  {v.suburb && (
                    <span className="text-[11px] text-neutral-400 shrink-0">
                      {v.suburb}
                    </span>
                  )}
                </button>
              ))}
              {placeGoogle.length > 0 && (
                <>
                  <p className="px-2 pt-2 text-[10px] font-medium uppercase tracking-wide text-neutral-400">
                    More places
                  </p>
                  {placeGoogle.map((r) => (
                    <button
                      key={r.place_id}
                      type="button"
                      disabled={!!placeBusy}
                      onClick={async () => {
                        setPlaceBusy(r.place_id);
                        try {
                          const v = await addGooglePlace(r.place_id);
                          setPlaceBusy(null);
                          await addPlace(v);
                        } catch (e) {
                          console.error("Google place add failed:", e);
                          setPlaceBusy(null);
                          showToast?.("Couldn't add that place");
                        }
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-neutral-50 active:scale-[0.99] transition disabled:opacity-50"
                    >
                      <span className="flex-1 min-w-0 truncate text-sm text-neutral-800">
                        {r.name}
                      </span>
                      <span className="text-[11px] text-neutral-400 shrink-0 truncate max-w-[110px]">
                        {placeBusy === r.place_id ? "Adding…" : r.address || ""}
                      </span>
                    </button>
                  ))}
                </>
              )}
              {/* Name-only place — a house, a park, someone's backyard. Its own
                  block, emphasised once they've tapped out with no match. */}
              {placeQ.trim().length >= 2 && (
                <div
                  className={`mt-2 rounded-xl border p-2.5 transition ${
                    placeBlurred && placeResults.length === 0
                      ? "border-[#455d3b] bg-[#edf2eb]"
                      : "border-neutral-200 bg-white"
                  }`}
                >
                  <button
                    type="button"
                    disabled={!!placeBusy}
                    onClick={async () => {
                      setPlaceBusy("personal");
                      const v = await createPersonalPlace(placeQ, userId);
                      setPlaceBusy(null);
                      if (v) await addPlace(v);
                      else showToast?.("Couldn't add that place");
                    }}
                    className="w-full flex items-center gap-2.5 text-left active:scale-[0.99] transition disabled:opacity-50"
                  >
                    <Home size={15} className="shrink-0 text-[#455d3b]" />
                    <span className="flex-1 min-w-0 truncate text-sm font-medium text-neutral-900">
                      {placeBusy === "personal"
                        ? "Adding…"
                        : `Use "${placeQ.trim()}"`}
                    </span>
                  </button>
                  <p className="mt-1 pl-[25px] text-[11px] leading-snug text-neutral-500">
                    A place of your own — just a name. No address, and it won't
                    appear on the map.
                  </p>
                </div>
              )}
            </div>
            <p className="mt-3 text-[10px] text-neutral-400">
              It joins this night's album and lands in your Been list.
            </p>
          </div>
        )}
        {/* SETTINGS (July 25, Mark: a cog next to "add more") — the photo
            link lives here, plus the owner's two guest switches. Check-ins
            are mini-events: most people never open this. */}
        {view === "settings" && (
          <div
            className={`flex-1 overflow-y-auto overscroll-contain ${screenPad} py-4 ${
              lookOn ? "bg-white" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => setView("card")}
              className="mb-3 text-xs font-medium text-[#455d3b]"
            >
              ‹ Back
            </button>
            {/* LOOK (Dec 16, Mark): how the night shows, picked by the HOST
                here in every tense (coming up, now, long after). Guests'
                cog never shows it: theirs is only what the host unlocked.
                Switching never touches photos; words are kept. */}
            {/* INVITE (Dec 22): the host adds, changes or removes the plan's
                cover. Offered while the plan is still coming up; one that
                already exists can be changed or removed in any tense. */}
            {iAmRootOwner && nightPerms && (tense === "coming_up" || invite?.shown) && (
              <div className="mb-5">
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                  Invite design
                </p>
                <p className="mb-2.5 text-xs text-neutral-500">
                  What people see before the day, at the top of the card. Pick
                  one, or add your own. It doesn't change the album's look.
                </p>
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
                <input
                  ref={inviteBgInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) setInviteBgFile(f);
                  }}
                />
                {/* THE PICKER (Dec 24): the app-drawn invites, then "Your
                    own". Tapping one chooses it. */}
                <div className="grid grid-cols-3 gap-2">
                  {INVITE_CHOICES.map((c) => {
                    const on = invite?.kind === c.kind;
                    return (
                      <button
                        key={c.kind}
                        type="button"
                        disabled={inviteBusy}
                        aria-pressed={on}
                        onClick={() => !on && pickDrawnInvite(c.kind)}
                        className="relative min-w-0 text-left active:scale-[0.98] transition disabled:opacity-60"
                      >
                        <span
                          className={`block overflow-hidden rounded-lg ${
                            on
                              ? "ring-2 ring-[#455d3b] ring-offset-2"
                              : "border border-neutral-200"
                          }`}
                        >
                          <DrawnInvite kind={c.kind} plan={invitePlan} photo={invite?.bgUrl} />
                        </span>
                        <span className="mt-1.5 block truncate text-xs font-medium text-neutral-800">
                          {c.name}
                        </span>
                        {on && (
                          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#455d3b] text-white">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={inviteBusy}
                    aria-pressed={!!invite?.url}
                    onClick={() => inviteInput.current?.click()}
                    className="relative min-w-0 text-left active:scale-[0.98] transition disabled:opacity-60"
                  >
                    {invite?.url ? (
                      <span className="block overflow-hidden rounded-lg ring-2 ring-[#455d3b] ring-offset-2">
                        <img
                          src={invite.url}
                          alt="Your own invite design"
                          className="block aspect-[5/7] w-full object-cover"
                        />
                      </span>
                    ) : (
                      <span
                        className="flex aspect-[5/7] w-full items-center justify-center rounded-lg border border-dashed border-neutral-300 text-neutral-400"
                      >
                        <Plus size={20} />
                      </span>
                    )}
                    <span className="mt-1.5 block truncate text-xs font-medium text-neutral-800">
                      {invite?.url ? "Your own · change" : "Your own"}
                    </span>
                    {invite?.url && (
                      <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#455d3b] text-white">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                </div>
                {/* BACKGROUND: the host's own photo behind the drawn ones.
                    It belongs to the invite, so every design redraws. */}
                <div className="mt-3 flex items-center gap-3 rounded-2xl border border-neutral-100 bg-white px-3 py-2.5">
                  {invite?.bgUrl && (
                    <img
                      src={invite.bgUrl}
                      alt="Your photo"
                      className="h-14 w-10 shrink-0 rounded-md object-cover"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-neutral-900">Your photo behind it</span>
                    <span className="block text-[11px] text-neutral-500">
                      Every design above redraws with it. The photo itself isn't changed.
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={() => inviteBgInput.current?.click()}
                    className="shrink-0 rounded-full bg-[#455d3b] px-3.5 py-2 text-xs font-medium text-white active:scale-95 transition disabled:opacity-50"
                  >
                    {invite?.bgUrl ? "Change" : "Add"}
                  </button>
                </div>
                {(invite?.bgUrl || invite?.shown) && (
                  <div className="mt-2 flex gap-4">
                    {invite?.bgUrl && (
                      <button
                        type="button"
                        disabled={inviteBusy}
                        onClick={dropInviteBg}
                        className="text-xs font-medium text-neutral-500 underline disabled:opacity-50"
                      >
                        Remove the photo
                      </button>
                    )}
                    {invite?.shown && (
                      <button
                        type="button"
                        disabled={inviteBusy}
                        onClick={dropInvite}
                        className="text-xs font-medium text-neutral-500 underline disabled:opacity-50"
                      >
                        No invite
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* ASK FOR RSVPS (Dec 22): only while the plan is coming up. */}
            {iAmRootOwner && nightPerms && tense === "coming_up" && (
              <button
                type="button"
                role="switch"
                aria-checked={askRsvps}
                disabled={askBusy}
                onClick={toggleAskRsvps}
                className="mb-5 flex w-full items-start gap-3 rounded-2xl border border-neutral-100 bg-white px-3 py-2.5 text-left active:scale-[0.99] transition disabled:opacity-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-neutral-900">
                    Ask for RSVPs
                  </span>
                  <span className="block text-[11px] text-neutral-500">
                    Friends reply on the card and everyone sees who's going.
                  </span>
                </span>
                <span
                  className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full px-0.5 transition ${
                    askRsvps ? "bg-[#455d3b]" : "bg-neutral-200"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition ${
                      askRsvps ? "translate-x-4" : ""
                    }`}
                  />
                </span>
              </button>
            )}
            {iAmRootOwner && nightPerms && (
              <div className="mb-5">
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                  Look
                </p>
                <p className="mb-2.5 text-xs text-neutral-500">
                  How it shows on the card, for everyone who opens it.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: null, name: "Plain", sub: "the usual" },
                    ...LOOKS.map((k) => ({ key: k, ...LOOK_INFO[k] })),
                  ].map((opt) => {
                    const on = nightLook.look === opt.key;
                    const Preview = lookParts(opt.key)?.Preview;
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        aria-pressed={on}
                        disabled={lookBusy}
                        onClick={() => setLook(opt.key)}
                        className={`relative min-w-0 rounded-2xl bg-white p-2 text-left active:scale-[0.98] transition disabled:opacity-60 ${
                          on
                            ? "border-2 border-[#455d3b]"
                            : "border border-neutral-200"
                        }`}
                      >
                        {Preview ? (
                          <Preview title={labelValue || thread.venueName} />
                        ) : (
                          <span className="relative block h-24 overflow-hidden rounded-lg border border-neutral-100 bg-white">
                            <span className="absolute left-2.5 right-2 top-2 truncate text-[12px] font-semibold text-neutral-900">
                              {labelValue || thread.venueName}
                            </span>
                            <span className="absolute left-2.5 right-2.5 bottom-2.5 grid grid-cols-3 gap-1">
                              <span className="h-7 rounded bg-neutral-300" />
                              <span className="h-7 rounded bg-neutral-300" />
                              <span className="h-7 rounded bg-neutral-300" />
                            </span>
                          </span>
                        )}
                        <span className="mt-1.5 block text-sm font-semibold text-neutral-900">
                          {opt.name}
                        </span>
                        <span className="block text-[11px] text-neutral-500">
                          {opt.sub}
                        </span>
                        {on && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#455d3b] text-[11px] text-white">
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {nightLook.look && (
                  <div className="mt-4">
                    {isOwner && (
                      <>
                        <label className="mb-1 block px-1 text-[11px] font-medium text-neutral-500">
                          Headline
                        </label>
                        <input
                          value={headlineDraft ?? labelValue}
                          onFocus={() => {
                            if (headlineDraft === null) setHeadlineDraft(labelValue);
                          }}
                          onChange={(e) => setHeadlineDraft(e.target.value)}
                          onBlur={saveHeadline}
                          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                          placeholder={thread.venueName || "What was on?"}
                          maxLength={80}
                          className="w-full rounded-full border border-neutral-200 px-4 py-2.5 text-base focus:outline-none focus:border-[#455d3b]"
                        />
                        <p className="mb-3 mt-1 px-1.5 text-[11px] text-neutral-500">
                          Same as the title.
                        </p>
                      </>
                    )}
                    <label className="mb-1 block px-1 text-[11px] font-medium text-neutral-500">
                      Line under it <span className="text-neutral-400">(optional)</span>
                    </label>
                    <input
                      value={taglineDraft ?? (nightLook.tagline || "")}
                      onFocus={() => {
                        if (taglineDraft === null) setTaglineDraft(nightLook.tagline || "");
                      }}
                      onChange={(e) => setTaglineDraft(e.target.value)}
                      onBlur={saveTagline}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      placeholder="come for one, stay for three"
                      maxLength={TAGLINE_MAX}
                      className="w-full rounded-full border border-neutral-200 px-4 py-2.5 text-base focus:outline-none focus:border-[#455d3b]"
                    />
                    <p className="mt-1 px-1.5 text-[11px] text-neutral-500">
                      Leave it empty and the first comment goes here.
                    </p>
                    <p className="mt-3 flex items-center gap-2 rounded-2xl bg-[#faf8f4] px-3.5 py-2.5 text-xs text-neutral-600">
                      <Camera size={14} className="shrink-0 text-[#455d3b]" />
                      <span>
                        <span className="font-medium text-neutral-800">Captions:</span>{" "}
                        open any photo and tap + caption.
                      </span>
                    </p>
                    {lookSkin?.wantsQuote && (
                      <p className="mt-2 rounded-2xl bg-[#faf8f4] px-3.5 py-2.5 text-xs text-neutral-600">
                        <span className="font-medium text-neutral-800">Pull quote:</span>{" "}
                        picks itself. It's the comment friends reacted to most.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* THIS NIGHT (Oct 9 doctrine): When shows the real date and is
                editable in every tense; one Show-on-map switch covers the
                live map now and the memory pin after. Root owner only. */}
            {iAmRootOwner && nightPerms && (
              <div className="mb-5">
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                  This night
                </p>
                <div className="rounded-2xl border border-neutral-100 overflow-hidden">
                  {whenEdit ? (
                    <div className="flex items-center gap-2 px-3 py-2.5">
                      <input
                        type="datetime-local"
                        value={whenDraft}
                        onChange={(e) => setWhenDraft(e.target.value)}
                        className="flex-1 min-w-0 bg-transparent text-base focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={whenBusy}
                        onClick={saveWhen}
                        className="shrink-0 rounded-full bg-[#455d3b] px-3 py-1.5 text-[11px] font-medium text-white active:scale-95 transition disabled:opacity-50"
                      >
                        {whenBusy ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWhenEdit(false)}
                        className="shrink-0 text-[11px] font-medium text-neutral-400"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setWhenDraft(toLocalInput(thread.timestamp));
                        setWhenEdit(true);
                      }}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-neutral-50"
                    >
                      <span className="flex-1 text-sm text-neutral-900">
                        When
                      </span>
                      <span className="text-xs text-neutral-500">
                        {new Date(thread.timestamp).toLocaleString("en-AU", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}{" "}
                        ›
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={mapBusy}
                    onClick={toggleShowMap}
                    className="flex w-full items-center gap-3 border-t border-neutral-100 px-3 py-2.5 text-left active:bg-neutral-50 disabled:opacity-50"
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm text-neutral-900">
                        Show on map
                      </span>
                      <span className="block text-[11px] text-neutral-500">
                        {tense === "past"
                          ? "your night stays on your and your friends' maps"
                          : tense === "coming_up"
                          ? "goes on the live map when it starts"
                          : "friends see you're out, right now"}
                      </span>
                    </span>
                    <span
                      className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full px-0.5 transition ${
                        showMapOn ? "bg-[#455d3b]" : "bg-neutral-200"
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full bg-white transition ${
                          showMapOn ? "translate-x-4" : ""
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>
            )}
            {mayShareLink ? (
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                Collect photos
              </p>
              <p className="mb-3 text-xs text-neutral-500">
                One link for the group chat. No app or account needed. Their
                photos land right here, visible to your friends.
              </p>
              {collectLink === null && (
                <p className="text-xs text-neutral-400">Loading…</p>
              )}
              {collectLink !== null && !photosLink && (
                <button
                  type="button"
                  disabled={collectBusy}
                  onClick={async () => {
                    // No more "create the album first" gate (Oct 9): if
                    // the night isn't an album yet, minting the link makes
                    // it one in the same breath.
                    if (!albumNight) {
                      const { error } = await supabase.rpc(
                        "create_night_album",
                        { p_activity_id: thread.activityId }
                      );
                      if (!error)
                        setNightPerms((prev) =>
                          prev ? { ...prev, isAlbum: true } : prev
                        );
                    }
                    collectAction(collectLink ? "photos" : "mint");
                  }}
                  className="w-full rounded-full bg-[#455d3b] py-2.5 text-sm font-medium text-white active:scale-[0.99] transition disabled:opacity-50"
                >
                  {collectBusy
                    ? "One sec…"
                    : collectLink
                    ? "Collect photos with your invite link"
                    : "Create collect link"}
                </button>
              )}
              {collectLink && !photosLink && (
                <button
                  type="button"
                  disabled={collectBusy}
                  onClick={() => collectAction("revoke")}
                  className="mt-2 w-full rounded-full border border-neutral-200 py-2 text-xs font-medium text-red-500 active:scale-95 transition disabled:opacity-50"
                >
                  Turn off the invite link
                </button>
              )}
              {photosLink && (
                <>
                  <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 px-3 py-2">
                    <span className="flex-1 truncate text-xs text-neutral-600">
                      flanit.co/c/{collectLink.token}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(collectUrl());
                        showToast?.("Link copied");
                      }}
                      className="shrink-0 rounded-full bg-[#455d3b] px-3 py-1 text-[11px] font-medium text-white active:scale-95 transition"
                    >
                      Copy
                    </button>
                  </div>
                  {/* QR: the in-person door. Long-press saves it on a
                      phone; "Save image" opens it full-size for printing. */}
                  {collectQr && (
                    <div className="mt-3 flex flex-col items-center">
                      <img
                        src={collectQr}
                        alt="QR code for the photo link"
                        className="h-40 w-40 rounded-2xl border border-neutral-200 bg-white p-2"
                      />
                      <a
                        href={collectQr}
                        download={`flanit-photos-${collectLink.token.slice(0, 8)}.png`}
                        className="mt-1.5 text-[11px] font-medium text-[#455d3b] underline underline-offset-2"
                      >
                        Save the QR
                      </a>
                      <p className="mt-0.5 text-[10px] text-neutral-400 text-center">
                        Stick it on a table — anyone can scan and add photos.
                      </p>
                    </div>
                  )}
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={shareCollectLink}
                      className="flex-1 rounded-full border border-[#455d3b] py-2 text-xs font-medium text-[#455d3b] active:scale-95 transition"
                    >
                      Share
                    </button>
                    <button
                      type="button"
                      disabled={collectBusy}
                      onClick={() => collectAction("rotate")}
                      className="flex-1 rounded-full border border-neutral-200 py-2 text-xs font-medium text-neutral-600 active:scale-95 transition disabled:opacity-50"
                    >
                      New link
                    </button>
                    <button
                      type="button"
                      disabled={collectBusy}
                      onClick={() => collectAction("revoke")}
                      className="flex-1 rounded-full border border-neutral-200 py-2 text-xs font-medium text-red-500 active:scale-95 transition disabled:opacity-50"
                    >
                      Turn off
                    </button>
                  </div>
                  <p className="mt-1.5 text-[10px] text-neutral-400">
                    Up to 10 photos per guest · you can delete anything a
                    guest adds · "New link" kills the old one.
                    {guestMode &&
                      " This is your invite link too, so turning it off stops replies."}
                  </p>
                </>
              )}
            </div>
            ) : (
              <p className="text-xs text-neutral-500">
                {thread.ownerName} is keeping the photo link to themselves for
                this one.
              </p>
            )}
            {iAmRootOwner && (
              <div className="mt-6 border-t border-neutral-100 pt-4">
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                  Guests
                </p>
                <p className="mb-3 text-xs text-neutral-500">
                  Everyone here can always add photos, comment and react.
                </p>
                <button
                  type="button"
                  disabled={permBusy}
                  onClick={togglePerm}
                  className="flex w-full items-start gap-3 rounded-2xl border border-neutral-100 bg-white px-3 py-2.5 text-left active:scale-[0.99] transition disabled:opacity-50"
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm text-neutral-900">
                      Let guests invite others
                    </span>
                    <span className="block text-[11px] text-neutral-500">
                      Once they're in, they can add their own friends and
                      share a link. Turn this off to keep the guest list yours.
                    </span>
                  </span>
                  <span
                    className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full px-0.5 transition ${
                      nightPerms?.canInvite ? "bg-[#455d3b]" : "bg-neutral-200"
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-white transition ${
                        nightPerms?.canInvite ? "translate-x-4" : ""
                      }`}
                    />
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            addPhotos(e.target.files);
            e.target.value = "";
          }}
        />
        {/* ONE SCROLLER for the whole night (July 24 — Mark: "you can only
            see one comment at a time"). The fixed-height card was stacking
            grid + join + reactions as rigid rows and giving comments only
            the leftover sliver; drags on the non-scrolling grid panned the
            page behind. Now everything between header and input scrolls as
            one region. overscroll-contain stops chaining to the page. */}
        {(view === "card" || view === "comments") && (
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
        {view === "card" && renderHeader(true)}
        {view === "card" &&
          planComing &&
          (askRsvps ? myInviteTag || anyInvited || canInviteMore : canInviteMore) && (
          <div className={`${blockMargin} mt-3 ${ps.box}`}>
            {askRsvps && myInviteTag &&
              (myReply && !replyEdit ? (
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <p className={ps.said}>
                    {ps.words(
                      myReply === "going"
                        ? "You're in"
                        : myReply === "maybe"
                        ? "You said maybe"
                        : "You can't make it"
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReplyEdit(true)}
                    className={ps.change}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="mb-2.5">
                  <p className={ps.ask}>
                    {ps.words("Are you in?")}
                  </p>
                  <div className="flex gap-2">
                    {[
                      ["going", "I'm in"],
                      ["maybe", "Maybe"],
                      ["cant", "Can't"],
                    ].map(([val, txt]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={replyBusy}
                        onClick={() => sendReply(val)}
                        className={`${ps.btn} ${
                          val === "going" || myReply === val ? ps.btnOn : ps.btnOff
                        }`}
                      >
                        {txt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            {askRsvps && (
            <div className="flex items-center justify-between gap-3">
              <p className={ps.tally}>
                {anyInvited ? tallyLine(replyTally) : "Nobody invited yet"}
              </p>
              <button
                type="button"
                onClick={() => {
                  loadTagFriends();
                  setView("people");
                }}
                className={ps.link}
              >
                Guest list
              </button>
            </div>
            )}
            {/* Guests may invite once they're in (their own copy of the plan
                is what an invite hangs off). Say so, or the host's "Let
                guests invite others" looks broken (Dec 23, Mark). */}
            {askRsvps && myInviteTag && !canInviteMore && nightPerms?.canInvite && (
              <p className={ps.hint}>
                Say you're in and you can invite people too.
              </p>
            )}
            {/* INVITE MORE (Dec 22, Mark: "as the host, I need the ability
                to invite more people"). Opens the card's existing people
                screen, where Add friends already lives. Shown to the host,
                and to guests only when the host lets guests invite. */}
            {canInviteMore && (
              <button
                type="button"
                onClick={() => {
                  loadTagFriends();
                  setView("people");
                }}
                className={ps.cta}
              >
                {anyInvited ? "Invite more people" : "Invite people"}
              </button>
            )}
          </div>
        )}
        {/* THE BANNER IS ABOUT PHOTOS (Dec 24, Mark: "Should there even be a
            banner there right now?"). While a plan is asking for RSVPs its
            link is the invite and lives in the guest list, so no banner.
            It shows when the plan starts, and before that only on a plan
            that just wants photos. */}
        {view === "card" && photosLink && !guestMode && !bannerClosed && mayShareLink && (
          <div className={`relative ${blockMargin} my-3 ${ps.banner}`}>
            <button
              type="button"
              aria-label="Close"
              onClick={closeBanner}
              className={ps.close}
            >
              <X size={14} />
            </button>
            <div className="flex items-center gap-3">
              {collectQr && (
                <img
                  src={collectQr}
                  alt="QR code for the photo link"
                  className={ps.qr}
                />
              )}
              <div className="min-w-0 flex-1">
                <p className={ps.bTitle}>
                  {ps.words("Your photo link is ready")}
                </p>
                <p className={ps.bText}>
                  {planComing
                    ? "Send it any time. Guests add photos once it starts, no app needed."
                    : "Anyone can add photos with it. No app needed."}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(collectUrl());
                      showToast?.("Link copied");
                    }}
                    className={ps.bBtn}
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    onClick={shareCollectLink}
                    className={ps.bBtn2}
                  >
                    Share
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* THE STRIP (Dec 17, Mark's "option 1"): reactions + the comments
            jump sit right under the title, so a long album can't bury
            them. Counts open the who-list; + opens the six emojis in
            place; "N comments ›" is the comments view. */}
        {view === "card" && (
          <ReactionStrip
            look={nightLook.look}
            counts={summarizeReactions(reactions, userId, null).counts}
            mine={summarizeReactions(reactions, userId, null).mine}
            disabled={reacting}
            onPick={(e) => react(e, null)}
            onSeeWho={() => setReactSheet({ photoId: null })}
            commentCount={(comments || []).length}
            onComments={() => {
              setView("comments");
              // Open the comments at their top, wherever the card was
              // scrolled to.
              setTimeout(() => {
                if (listRef.current) listRef.current.scrollTop = 0;
              }, 0);
            }}
          />
        )}
        {/* ADD-HOST banner (July 25, Mark): anyone ON the night (came via a
            collect link / join) who isn't friends with the card's owner yet
            gets the ask right here — below the header, above the album. */}
        {view === "card" &&
          thread.ownerId &&
          thread.ownerId !== userId &&
          (joined === true || !!myActivityId) &&
          friendState[thread.ownerId] !== "friend" && (
            <div className="mx-4 mt-3 flex items-center gap-3 rounded-2xl bg-[#edf2eb] border border-[#cdd9c6] p-3">
              <p className="flex-1 min-w-0 text-xs text-[#2f3f29]">
                {friendState[thread.ownerId] === "pending_in"
                  ? `${thread.ownerName} already asked to be friends — accept?`
                  : `You were at ${thread.venueName} with ${thread.ownerName} — add them as a friend?`}
              </p>
              <button
                type="button"
                disabled={friendState[thread.ownerId] === "pending_out"}
                onClick={() =>
                  friendState[thread.ownerId] === "pending_in"
                    ? acceptFriendFromAlbum(thread.ownerId)
                    : addFriendFromAlbum(thread.ownerId)
                }
                className="shrink-0 rounded-full bg-[#455d3b] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60 active:scale-95 transition"
              >
                {friendState[thread.ownerId] === "pending_in"
                  ? "Accept"
                  : friendState[thread.ownerId] === "pending_out"
                  ? "Requested"
                  : "Add friend"}
              </button>
            </div>
          )}
        {/* PLAIN check-in (Aug 21, design A "receipt"): no grid at all —
            the album offer is one quiet row under the people, above the
            conversation. */}
        {/* HOW WAS IT? (Oct 12, stage 3) — memory stars on your own past
            night; the unrated row carries the honesty exit. */}
        {view === "card" &&
          tense === "past" &&
          (isOwner ? thread.activityId : myActivityId) && (
            <div className="px-5 pt-3">
              {didntGo ? (
                <div className="flex items-center gap-2 rounded-2xl bg-[#faf8f4] px-3.5 py-2.5">
                  <span className="flex-1 text-xs font-medium text-neutral-700">
                    Didn't happen?
                  </span>
                  {iAmRootOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setDidntGo(false);
                        setWhenDraft(toLocalInput(thread.timestamp));
                        setWhenEdit(true);
                        setView("settings");
                      }}
                      className="shrink-0 rounded-full border border-[#455d3b] px-3 py-1.5 text-[11px] font-medium text-[#455d3b] active:scale-95 transition"
                    >
                      Pick a new date
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={leaving}
                    onClick={leaveNight}
                    className="shrink-0 rounded-full border border-red-200 px-3 py-1.5 text-[11px] font-medium text-red-600 active:scale-95 transition disabled:opacity-50"
                  >
                    {leaving ? "Removing…" : "Remove it"}
                  </button>
                  <button
                    type="button"
                    aria-label="Never mind"
                    onClick={() => setDidntGo(false)}
                    className="shrink-0 text-xs text-neutral-400"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-2xl bg-[#faf8f4] px-3.5 py-2">
                  <span className="shrink-0 text-xs font-medium text-neutral-700">
                    {myRating ? "Your rating" : "How was it?"}
                  </span>
                  <span className="flex flex-1 items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-label={`${n} star${n === 1 ? "" : "s"}`}
                        disabled={ratingBusy}
                        onClick={() => rateNight(n)}
                        className={`text-lg leading-none active:scale-110 transition ${
                          myRating && n <= myRating
                            ? "text-[#f4a820]"
                            : "text-neutral-300"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </span>
                  {!myRating && (
                    <button
                      type="button"
                      onClick={() => setDidntGo(true)}
                      className="shrink-0 text-[10px] font-medium text-neutral-400 underline underline-offset-2"
                    >
                      We didn't end up going
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        {/* ADD PHOTOS (Oct 9 doctrine, Mark: "Add photos on one line").
            The text link IS the album ask — no box, no yes/no, no modal.
            The first photo creates the album (see addPhotos); declining is
            just never tapping. Shows only while the card has no photos;
            once one lands, the grid below takes over with its add tile.
            Hidden on Coming Up — nothing has happened yet. */}
        {/* On EVERY tense incl. Coming Up (Mark, Oct 9 field pass — the
            universal card means universal; pre-day photos are the plan's
            moodboard, and the collect link pre-day was always the point). */}
        {view === "card" &&
          uploadTargetId &&
          photos.length === 0 &&
          pending.length === 0 && (
            <div className={lookSkin ? lookSkin.addWrap : "px-5 pt-3"}>
              {/* A look dresses the same link as its own button. With no
                  photos yet the card is just a slim version of the album
                  (Dec 17). */}
              {lookSkin ? (
                <lookSkin.AddRow
                  tense={tense}
                  onAdd={() => fileInputRef.current?.click()}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#455d3b] active:scale-95 transition"
                >
                  <Camera size={14} /> Add photos
                </button>
              )}
            </div>
          )}
        {/* COLLECT-LINK SIGNPOST (Aug 30, Mark: "the collect link is hidden
            in the settings — should it be?"). Every album card carries the
            row; tapping it goes to SETTINGS, the one counter where the link
            actually lives (share/copy/revoke) — no duplicated share plumbing
            on the face. Events arrive minted (auto-mint at creation), casual
            albums read "Set up" until someone chooses — the link stays a
            deliberate act outside events. */}
        {/* (Oct 9 doctrine: the collect-link signpost row retired from the
            card face — Mark's ratified card structure has no sage rows; the
            link lives in settings, one tap behind the gear. Flag if missed
            in the field.) */}
        {/* Photo GRID (July 23 redesign) — ALBUM nights only. 3-up, capped
            with a "+N more" tile; a small strip in expanded comments. */}
        {/* Grid renders on PHOTO PRESENCE (Oct 9) — the album/plain split
            died with the Create-album tile; a night with photos is the
            album, full stop. */}
        {view === "card" && (photos.length > 0 || pending.length > 0) && (
          lookSkin ? (
          // THE LOOK'S GALLERY (Darkroom: the collage, Dec 17. Magazine:
          // the spread; its cover already shows the first photo).
          <div className={lookSkin.galleryWrap}>
            <lookSkin.Gallery
              photos={photos.slice(lookCover ? 1 : 0)}
              quote={lookQuote}
              pick={lookSkin.wantsPick ? sheetPick(photos, reactions) : -1}
              moreCount={0}
              morePhoto={null}
              pending={pending}
              showAdd={false}
              addLabel={
                myPhotoCount + pending.length === 0 ? "+ ADD PHOTOS" : "+ MORE"
              }
              seed={nightPerms?.rootId || thread.activityId}
              onOpen={(p) => setLightbox(p)}
              onMore={() => {}}
              onAdd={() => fileInputRef.current?.click()}
            />
          </div>
          ) : (
          <div className="px-4 pt-3">
            <div className="grid grid-cols-3 gap-1.5">
              {photos.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setLightbox(p)}
                  className="relative aspect-square active:scale-95 transition"
                >
                  <img
                    src={p.url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full rounded-lg object-cover"
                  />
                  {p.kind === "video" && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center text-sm">
                        ▶
                      </span>
                    </span>
                  )}
                  <span className="absolute bottom-1 left-1 rounded-full ring-2 ring-white">
                    <FriendAvatar profile={mediaProfiles[p.user_id]} small />
                  </span>
                </button>
              ))}
              {pending.map((p) => (
                <div key={p.key} className="relative aspect-square">
                  {p.preview ? (
                    <img
                      src={p.preview}
                      alt=""
                      className="h-full w-full rounded-lg object-cover opacity-60"
                    />
                  ) : (
                    <span className="flex h-full w-full rounded-lg bg-neutral-800/80 text-white items-center justify-center text-lg">
                      {p.isVideo ? "▶" : "…"}
                    </span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white">
                      {p.progress != null
                        ? `Uploading ${p.progress}%`
                        : "Uploading…"}
                    </span>
                  </span>
                </div>
              ))}
              {/* (The dashed camera tile retired Dec 17: "Add photos" is the
                  camera button in the bottom bar, always in reach.) */}
              {/* (Plain-night Create-album row moved ABOVE the grid section
                  — the grid itself is album-only now.) */}
            </div>
          </div>
          )
        )}
        {view === "card" && joinEligible && joined === false && (
          <div className="px-5 pt-3">
            <button
              type="button"
              onClick={async () => {
                onClose();
                // Second arg = the night-graph edge: joining links your new
                // check-in into THIS night (July 23 model).
                const act = await onCheckIn(thread.venueObj, thread.activityId);
                if (act) {
                  // If the owner ALREADY tagged you (nudge unseen), your join
                  // is the second consent — auto-accept, no questions asked.
                  // Otherwise: a SELF-REQUESTED tag the owner accepts or
                  // declines; until accepted it renders nowhere.
                  const { data: existingTag } = await supabase
                    .from("activity_tags")
                    .select("id, status, requested_by")
                    .eq("activity_id", thread.activityId)
                    .eq("tagged_user_id", userId)
                    .maybeSingle();
                  if (existingTag && existingTag.requested_by !== userId) {
                    if (existingTag.status !== "accepted") {
                      await supabase
                        .from("activity_tags")
                        .update({
                          status: "accepted",
                          responded_at: new Date().toISOString(),
                        })
                        .eq("id", existingTag.id);
                    }
                    // Reciprocal: your shard says "with [owner]" too.
                    await supabase.from("activity_tags").upsert(
                      {
                        activity_id: act.id,
                        tagged_user_id: thread.ownerId,
                        status: "accepted",
                        responded_at: new Date().toISOString(),
                      },
                      {
                        onConflict: "activity_id,tagged_user_id",
                        ignoreDuplicates: true,
                      }
                    );
                    sendPush(
                      thread.ownerId,
                      "You're together 🎉",
                      `They're at ${thread.label || thread.venueName} with you`
                    );
                  } else if (!existingTag) {
                    await supabase.from("activity_tags").upsert(
                      {
                        activity_id: thread.activityId,
                        tagged_user_id: userId,
                        requested_by: userId,
                        status: "pending",
                      },
                      {
                        onConflict: "activity_id,tagged_user_id",
                        ignoreDuplicates: true,
                      }
                    );
                    sendPush(
                      thread.ownerId,
                      "Someone's here too",
                      `They're at ${thread.label || thread.venueName} too — add them to your check-in?`
                    );
                  }
                }
              }}
              className="w-full rounded-full bg-[#455d3b] py-2.5 text-sm font-medium text-white active:scale-[0.99] transition"
            >
              I'm here too — join {thread.ownerName}
            </button>
          </div>
        )}
        {view === "card" && joinEligible && joined === true && (
          <div className="px-5 pt-3">
            <p className="w-full rounded-full bg-[#edf2eb] border border-[#cdd9c6] py-2.5 text-center text-sm font-medium text-[#455d3b]">
              You're here too ✓
            </p>
          </div>
        )}
        {/* (Reactions moved to the strip under the title, Dec 17.) */}
        {view === "comments" && photos.length > 0 && (
          <div className="px-4 pt-3">
            <button
              type="button"
              onClick={() => setView("card")}
              className={social.back}
            >
              ‹ Back
            </button>
            <div className="flex gap-2 overflow-x-auto px-0.5 pb-2 pt-1">
              {photos.map((p) => (
                <button
                  key={`mini_${p.id}`}
                  type="button"
                  onClick={() => setLightbox(p)}
                  className="shrink-0"
                >
                  <img
                    src={p.url}
                    alt=""
                    loading="lazy"
                    className={social.thumb}
                  />
                </button>
              ))}
            </div>
          </div>
        )}
        <div className={`px-5 py-3 ${social.list}`}>
          {comments === null && (
            <p className={social.loading}>Loading…</p>
          )}
          {/* Empty thread = just the line (July 25, Mark: don't show the
              owner block at all). It dated from when an empty card was bare;
              the owner now appears in the header AND the avatar row, and it
              rendered inconsistently anyway — only some openers passed
              ownerProfile. */}
          {comments !== null && comments.length === 0 && (
            <div className="py-4 text-center">
              <p className={social.empty}>
                No comments yet. Say something.
              </p>
            </div>
          )}
          <div className="space-y-3.5">
            {(view === "comments"
              ? comments || []
              : (comments || []).slice(-2)
            ).map((c) => (
              <div key={c.id} className={social.row}>
                <button
                  type="button"
                  aria-label="View profile"
                  onClick={() => onOpenProfile?.(c.user_id)}
                  className="shrink-0 active:scale-95 transition"
                >
                  <FriendAvatar profile={c.profile} small />
                </button>
                <div className="flex-1 min-w-0">
                  <p className={social.meta}>
                    <button
                      type="button"
                      onClick={() => onOpenProfile?.(c.user_id)}
                      className={social.name}
                    >
                      {c.profile?.display_name || "Someone"}
                    </button>{" "}
                    · {timeAgoShort(c.created_at)}
                  </p>
                  <p className={social.body}>{c.body}</p>
                  {commentReactionRow(c)}
                </div>
              </div>
            ))}
          </div>
          {view === "card" && (comments || []).length > 2 && (
            <button
              type="button"
              onClick={() => setView("comments")}
              className={social.more}
            >
              See more comments ({comments.length})
            </button>
          )}
        </div>
        </div>
        )}
        {/* People view — the album's cast, split into your friends and
            "others in the album" with Add friend (graph growth, per mock).
            Lives OUTSIDE the card/comments scroller (own view, own scroll). */}
        {view === "people" && (
          <div
            className={`flex-1 overflow-y-auto overscroll-contain ${screenPad} py-4 ${
              lookOn ? (guestMode ? ps.paper : "bg-white") : ""
            }`}
          >
            <button
              type="button"
              onClick={() => setView("card")}
              className="mb-3 text-xs font-medium text-[#455d3b]"
            >
              ‹ Back
            </button>
            {guestMode && (
              <GuestList
                look={nightLook.look}
                line={guestLine(replyTally)}
                tally={memberTally}
                linkReplies={linkReplies}
                profiles={replyProfiles}
                hostId={nightPerms?.ownerId}
                userId={userId}
                isHost={iAmRootOwner}
                onOpenProfile={onOpenProfile}
                onRemove={dropLinkReply}
                link={mayHoldLink ? collectLink : undefined}
                qr={collectQr}
                linkBusy={collectBusy}
                onMakeLink={() => collectAction("invite")}
                onCopy={copyLink}
                onShare={shareInviteLink}
                canLeave={nightPeople.some((p) => p.id === userId)}
                leaving={leaving}
                leaveArm={leaveArm}
                onLeave={() => (leaveArm ? leaveNight() : setLeaveArm(true))}
                canAdd={canInviteMore}
                adding={addingFriends}
                onToggleAdd={() => setAddingFriends((v) => !v)}
              />
            )}
            {!guestMode && (() => {
              const others = nightPeople.filter(
                (p) => p.id !== userId && friendState[p.id] !== "friend"
              );
              const friendsHere = nightPeople.filter(
                (p) => p.id === userId || friendState[p.id] === "friend"
              );
              return (
                <>
                  {friendsHere.length > 0 && (
                    <>
                      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                        Your friends
                      </p>
                      <div className="space-y-2 mb-4">
                        {friendsHere.map((p) => (
                          <div key={p.id} className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenProfile?.(p.id)}
                              className="flex items-center gap-3 flex-1 min-w-0 text-left"
                            >
                              <FriendAvatar profile={p} small />
                              <span className="truncate text-sm text-neutral-800">
                                {p.display_name || "Someone"}
                                {p.id === userId ? " (you)" : ""}
                              </span>
                            </button>
                            {p.id === userId && (
                              <button
                                type="button"
                                disabled={leaving}
                                onClick={() =>
                                  leaveArm ? leaveNight() : setLeaveArm(true)
                                }
                                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium active:scale-95 transition disabled:opacity-50 ${
                                  leaveArm
                                    ? "border-red-500 bg-red-500 text-white"
                                    : "border-neutral-200 text-neutral-500"
                                }`}
                              >
                                {leaving
                                  ? "Leaving…"
                                  : leaveArm
                                  ? "Really leave?"
                                  : "Remove"}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  {others.length > 0 && (
                    <>
                      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                        Others in the album
                      </p>
                      <div className="space-y-2">
                        {others.map((p) => (
                          <div key={p.id} className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenProfile?.(p.id)}
                              className="flex items-center gap-3 flex-1 min-w-0 text-left"
                            >
                              <FriendAvatar profile={p} small />
                              <span className="truncate text-sm text-neutral-800">
                                {p.display_name || "Someone"}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={friendState[p.id] === "pending_out"}
                              onClick={() =>
                                friendState[p.id] === "pending_in"
                                  ? acceptFriendFromAlbum(p.id)
                                  : addFriendFromAlbum(p.id)
                              }
                              className="shrink-0 rounded-full bg-[#455d3b] text-white text-xs font-medium px-3 py-1.5 disabled:opacity-50"
                            >
                              {friendState[p.id] === "pending_in"
                                ? "Accept"
                                : friendState[p.id] === "pending_out"
                                ? "Requested"
                                : "Add friend"}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              );
            })()}
            {/* ADD FRIENDS (Oct 9: the combined View / add screen — the old
                "add more" picker's rows, same consent flow, hidden when the
                viewer can't invite). */}
            {(isOwner || uploadTargetId) && mayInvite && (!guestMode || addingFriends) && (
              <div className="mt-5 border-t border-neutral-100 pt-4">
                <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                  Add friends
                </p>
                {tagFriends === null && (
                  <p className="text-xs text-neutral-400">Loading friends…</p>
                )}
                {tagFriends !== null && tagFriends.length === 0 && (
                  <p className="text-xs text-neutral-400">
                    No friends on Flanit yet.
                  </p>
                )}
                {tagFriends !== null && tagFriends.length > 0 && (
                  <>
                    {tagFriends.length > TAG_SEARCH_THRESHOLD && (
                      <input
                        value={tagQ}
                        onChange={(e) => setTagQ(e.target.value)}
                        placeholder="Search friends"
                        className="mb-3 w-full rounded-full border border-neutral-200 px-4 py-2 text-base focus:outline-none focus:border-[#455d3b]"
                      />
                    )}
                    <div className="space-y-2.5">
                      {tagFriends
                        .filter((f) => {
                          const q = tagQ.trim().toLowerCase();
                          return (
                            !q ||
                            (f.display_name || "").toLowerCase().includes(q) ||
                            (f.username || "").toLowerCase().includes(q)
                          );
                        })
                        .map((f) => {
                          const on = taggedIds.has(f.id);
                          const accepted = tagStatusById[f.id] === "accepted";
                          return (
                            <div key={f.id} className="flex items-center gap-3">
                              <FriendAvatar profile={f} small />
                              <span className="flex-1 min-w-0 truncate text-sm text-neutral-800">
                                {f.display_name || "Someone"}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleTag(f.id)}
                                className={`shrink-0 rounded-full text-xs font-medium px-3 py-1.5 active:scale-95 transition ${
                                  on && accepted
                                    ? "bg-[#455d3b] text-white"
                                    : on
                                    ? "border border-[#455d3b] text-[#455d3b]"
                                    : "bg-[#455d3b] text-white"
                                }`}
                              >
                                {on
                                  ? accepted
                                    ? "Added ✓"
                                    : "Invited"
                                  : "Add"}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                    <p className="mt-1.5 text-[10px] text-neutral-400">
                      They'll be asked before their friends see anything.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {(view === "card" || view === "comments") && (
        <div className={social.bar}>
          {/* ADD PHOTOS lives here now (Dec 17, Mark): a camera button
              next to the comment box, always in reach. A night with no
              photos still shows its big "+ ADD PHOTOS" row above. */}
          {uploadTargetId && (
            <button
              type="button"
              aria-label="Add photos"
              onClick={() => fileInputRef.current?.click()}
              className={social.camera}
            >
              <Camera size={20} />
            </button>
          )}
          {/* text-base or larger: sub-16px inputs make iOS Safari auto-zoom
              on focus. */}
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Add a comment"
            maxLength={500}
            className={social.input}
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || !body.trim()}
            aria-label="Send"
            className={social.send}
          >
            <Send size={18} />
          </button>
        </div>
        )}
      </div>
      {lightbox && (
        // Full-screen viewer (Mark's Sept 2026 design) — see MediaViewer.js.
        // Data stays here; the viewer is chrome + gestures.
        <MediaViewer
          photos={photos}
          photo={lightbox}
          onStep={stepLightbox}
          onClose={() => setLightbox(null)}
          userId={userId}
          mediaProfiles={mediaProfiles}
          onOpenProfile={onOpenProfile}
          reactions={reactions}
          reacting={reacting}
          onReact={(emoji, photo, comment) => react(emoji, photo, comment)}
          comments={photoComments}
          commentBody={photoBody}
          onCommentBodyChange={setPhotoBody}
          onSendComment={sendPhotoComment}
          sending={photoSending}
          canDelete={
            lightbox.user_id === userId ||
            (lightbox.via_link && lightbox.activity_id === uploadTargetId)
          }
          deleteArm={deleteArm}
          onArmDelete={() => setDeleteArm(true)}
          onDelete={removeMedia}
          deleting={deleting}
          downloading={downloading}
          onSave={downloadOriginal}
          canCaption={iAmRootOwner}
          onSaveCaption={saveCaption}
          isIOS={isIOS}
          initialSheet={
            thread.photoId === lightbox.id && thread.openComments
              ? "comments"
              : null
          }
        />
      )}
      {/* "See reactions ›" who-list. z-3850: above the lightbox (3800),
          below ProfileLookupScreen (3900) so profile tap-throughs land on
          top and Back returns here. Stays open under the profile, same as
          the card itself. */}
      {reactSheet && (
        <div
          className="fixed inset-0 z-[3850] bg-black/40 flex items-end"
          onClick={() => setReactSheet(null)}
        >
          <div
            className="w-full max-h-[60%] rounded-t-2xl bg-white flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <p className="text-sm font-semibold text-neutral-900">
                Reactions
              </p>
              <button
                type="button"
                onClick={() => setReactSheet(null)}
                aria-label="Close"
                className="p-1 text-neutral-400"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
              {(() => {
                const rows = reactions.filter((r) => {
                  const pid = r.photo_id ?? null;
                  const cid = r.comment_id ?? null;
                  if (reactSheet.commentId) return cid === reactSheet.commentId;
                  return pid === reactSheet.photoId && cid === null;
                });
                if (rows.length === 0)
                  return (
                    <p className="py-2 text-xs text-neutral-400">
                      No reactions yet.
                    </p>
                  );
                return (
                  <div className="space-y-1">
                    {rows.map((r) => {
                      const p = mediaProfiles[r.user_id] || null;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => onOpenProfile?.(r.user_id)}
                          className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left active:bg-neutral-50"
                        >
                          <FriendAvatar profile={p} small />
                          <span className="flex-1 min-w-0 truncate text-sm text-neutral-900">
                            {r.user_id === userId
                              ? "You"
                              : p?.display_name || p?.username || "Someone"}
                          </span>
                          <span className="text-lg">{r.emoji}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      {/* "Fit it" for a new or changed invite (settings). Inside this
          card's own fixed layer: no new z-index rung. */}
      {inviteFile && (
        <InviteFit
          file={inviteFile}
          showToast={showToast}
          onClose={() => !inviteBusy && setInviteFile(null)}
          onUse={applyInvite}
        />
      )}
      {inviteBgFile && (
        <InviteFit
          file={inviteBgFile}
          showToast={showToast}
          onClose={() => !inviteBusy && setInviteBgFile(null)}
          onUse={applyInviteBg}
        />
      )}
    </div>,
    document.body
  );
}
