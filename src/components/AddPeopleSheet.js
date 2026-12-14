// ADD PEOPLE (Mark, Dec 14, 2026): the host brings more people into a
// shortlist after it's been sent, from the board (the "Add" chip next to the
// faces, or the cog's "Add people"). Two populations, two doors (01-context):
// Flanit friends get an invite (push + Activity item); everyone else gets the
// link. useSessionInvites is the ONE copy of the invite + link logic, shared
// with the post-send share screen (InviteShareScreen in App.js), so the two
// can never drift apart.
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { X } from "lucide-react";
import { supabase } from "../supabaseClient";
import { sendPush } from "../lib/push";

export function useSessionInvites({
  sessionId,
  userId,
  mode = "concurrent",
  inviterName,
  showToast,
}) {
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState([]);
  const [invitedIds, setInvitedIds] = useState(() => new Set());
  const [invitingId, setInvitingId] = useState(null);
  const shareUrl = sessionId
    ? `${window.location.origin}/s/${sessionId}`
    : "";

  // The host's accepted friends + who's already been invited to this session.
  useEffect(() => {
    if (!userId || !sessionId) return;
    let cancelled = false;
    (async () => {
      const { data: fr } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id, status")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
        .eq("status", "accepted");
      const otherIds = (fr || []).map((f) =>
        f.requester_id === userId ? f.addressee_id : f.requester_id
      );
      if (otherIds.length === 0) {
        if (!cancelled) setFriends([]);
        return;
      }
      const [profsRes, invRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", otherIds),
        supabase
          .from("session_invites")
          .select("invitee_id")
          .eq("session_id", sessionId),
      ]);
      if (cancelled) return;
      setFriends(profsRes.data || []);
      setInvitedIds(new Set((invRes.data || []).map((r) => r.invitee_id)));
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, sessionId]);

  async function inviteFriend(friendId) {
    setInvitingId(friendId);
    const { error } = await supabase.rpc("invite_to_session", {
      p_session_id: sessionId,
      p_invitee_id: friendId,
    });
    setInvitingId(null);
    if (error) {
      console.error("invite_to_session failed:", error);
      showToast?.("Couldn't send invite");
      return;
    }
    // A session invite is the most time-sensitive thing in the app — a Right
    // Now session is over in ten minutes — and until July 31 it created an
    // in-app Activity item and NOTHING else, so it only reached people who
    // happened to open Flanit. Deep-links straight to the join screen.
    sendPush(
      friendId,
      mode === "curated" ? "A shortlist for you" : "Pick a place together",
      inviterName
        ? `${inviterName} wants you in`
        : "A friend wants you in",
      `/s/${sessionId}`
    );
    setInvitedIds((prev) => new Set([...prev, friendId]));
    showToast?.("Invite sent");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  }

  async function shareLink() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join my session",
          text: "Help me pick a place",
          url: shareUrl,
        });
      } catch (err) {
        // user cancelled or share failed; no-op
      }
    } else {
      copyLink();
    }
  }

  return {
    friends,
    invitedIds,
    invitingId,
    inviteFriend,
    shareUrl,
    copied,
    copyLink,
    shareLink,
  };
}

// The sheet. Portaled to body with its own scroll (standing rule 6); z 3300 =
// the sheets rung of the ladder, above the board (2000).
export function AddPeopleSheet({
  sessionId,
  userId,
  inviterName,
  showToast,
  participantIds = [],
  onClose,
}) {
  const {
    friends,
    invitedIds,
    invitingId,
    inviteFriend,
    shareUrl,
    copied,
    copyLink,
    shareLink,
  } = useSessionInvites({
    sessionId,
    userId,
    mode: "curated",
    inviterName,
    showToast,
  });
  const [showQr, setShowQr] = useState(false);
  // Friends already IN the session aren't offered again.
  const inSession = new Set(participantIds);
  const addable = friends.filter((f) => !inSession.has(f.id));

  return createPortal(
    <div
      className="fixed inset-0 z-[3300] flex items-end justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Add people"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Add people</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 active:scale-95"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mb-2 text-sm font-semibold text-neutral-800">
          Your Flanit friends
        </p>
        {addable.length === 0 ? (
          <p className="mb-5 text-sm text-neutral-500">
            {friends.length === 0
              ? "No Flanit friends to add yet. Send them the link below."
              : "All your Flanit friends are already in."}
          </p>
        ) : (
          <div className="mb-5 space-y-2">
            {addable.map((f) => {
              const name =
                f.display_name?.trim() ||
                (f.username ? `@${f.username}` : "Friend");
              const invited = invitedIds.has(f.id);
              return (
                <div key={f.id} className="flex items-center gap-3">
                  {f.avatar_url ? (
                    <img
                      src={f.avatar_url}
                      alt={name}
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#455d3b]/10 text-[#455d3b] text-sm font-medium">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="flex-1 min-w-0 truncate text-sm text-neutral-800">
                    {name}
                  </span>
                  <button
                    type="button"
                    disabled={invited || invitingId === f.id}
                    onClick={() => inviteFriend(f.id)}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium disabled:opacity-70 ${
                      invited
                        ? "bg-neutral-100 text-neutral-400"
                        : "bg-[#455d3b] text-white active:scale-95"
                    }`}
                  >
                    {invited ? "Invited" : invitingId === f.id ? "…" : "Invite"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="mb-2 text-sm font-semibold text-neutral-800">
          Not on Flanit? Send them the link
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="rounded-2xl bg-white border border-neutral-200 py-3 text-sm font-medium text-neutral-700 active:scale-[0.98] transition"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
          <button
            type="button"
            onClick={shareLink}
            className="rounded-2xl bg-[#455d3b] py-3 text-sm font-medium text-white active:scale-[0.98] transition"
          >
            Share
          </button>
        </div>
        {shareUrl && (
          <div className="mt-3 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="text-xs font-medium text-[#455d3b] underline underline-offset-2"
            >
              {showQr ? "Hide QR code" : "Show QR code"}
            </button>
            {showQr && (
              <div className="mt-3 rounded-2xl bg-white p-3 border border-neutral-100">
                <QRCodeSVG value={shareUrl} size={170} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
