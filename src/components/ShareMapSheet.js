// SHARE MAP (Mark, Dec 14, 2026): the + sheet's "Share map". Shares a set
// of places as a link anyone can open (flanit.co/m/<token>): a whole list
// LIVE, or a narrowed view as a SNAPSHOT (rules in lib/shareMap.js). The
// link is only created when the host taps "Create link"; THEN the ways to
// send it appear (Flanit friends get a push + Activity item; anyone else
// gets copy / share / QR). Creating first also keeps iOS happy: copy and
// share run in their own tap, never after a network wait.
// Portaled to body (rule 6); z 3300 = the sheets rung.
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { X, Check } from "lucide-react";
import { supabase } from "../supabaseClient";
import { sendPush } from "../lib/push";
import { planShare, SHARE_MAP_MAX } from "../lib/shareMap";

function thumbSrc(v) {
  const u = v?.primary_image;
  return u ? `/api/place-photo?url=${encodeURIComponent(u)}` : null;
}

export function ShareMapSheet({
  source,
  userId,
  myName,
  venues = [],
  pickLists = null, // [{ key, name, emoji, ids }] for the "Which list?" step
  showToast,
  onClose,
}) {
  const [chosenList, setChosenList] = useState(null);
  const effective =
    source?.from === "pick" && chosenList
      ? { from: "list", list: chosenList }
      : source;
  const options = useMemo(() => planShare(effective), [effective]);
  const [selectedId, setSelectedId] = useState(null);
  const selected =
    options.find((o) => o.id === selectedId) || options[0] || null;
  const [title, setTitle] = useState("");
  useEffect(() => {
    setTitle(selected?.title || "");
  }, [selected?.id, selected?.title]);

  const [token, setToken] = useState(null);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [friends, setFriends] = useState([]);
  const [sentIds, setSentIds] = useState(() => new Set());
  const [sendingId, setSendingId] = useState(null);

  const venueById = useMemo(() => {
    const m = new Map();
    for (const v of venues) m.set(v.id, v);
    return m;
  }, [venues]);
  // Spots aren't venues (Dec 17): no venue thumbnails, and they count as spots.
  const isSpots = selected?.kind === "spots";
  const unit = (n) => (isSpots ? (n === 1 ? "spot" : "spots") : n === 1 ? "place" : "places");
  const thumbs = (isSpots ? [] : selected?.venueIds || [])
    .map((id) => venueById.get(id))
    .filter(Boolean)
    .slice(0, 4);
  const shareUrl = token ? `${window.location.origin}/m/${token}` : "";
  const finalTitle = (selected?.live ? selected.title : title.trim() || selected?.title || "My map").slice(0, 80);

  // Accepted friends, loaded once the link exists (that's when they show).
  useEffect(() => {
    if (!token || !userId) return;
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
      if (otherIds.length === 0) return;
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", otherIds);
      if (!cancelled) setFriends(profs || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [token, userId]);

  async function createLink() {
    if (!selected || creating || selected.tooMany || selected.empty) return;
    setCreating(true);
    try {
      let tok = null;
      // A live list keeps ONE link: re-sharing the same list reuses it.
      if (selected.live) {
        let q = supabase
          .from("shared_maps")
          .select("token")
          .eq("owner_id", userId)
          .eq("kind", selected.kind)
          .eq("revoked", false)
          .order("created_at", { ascending: false })
          .limit(1);
        q =
          selected.kind === "list"
            ? q.eq("list_id", selected.listId)
            : q.is("list_id", null);
        const { data: existing } = await q;
        tok = existing?.[0]?.token || null;
      }
      if (!tok) {
        const { data, error } = await supabase
          .from("shared_maps")
          .insert({
            kind: selected.kind,
            list_id: selected.kind === "list" ? selected.listId : null,
            title: finalTitle,
            emoji: selected.emoji || "📍",
            venue_ids: selected.kind === "snapshot" ? selected.venueIds : [],
          })
          .select("token")
          .single();
        if (error) throw error;
        tok = data.token;
      }
      setToken(tok);
    } catch (e) {
      console.error("Share map: couldn't create the link:", e);
      showToast?.("Couldn't create the link. Try again");
    } finally {
      setCreating(false);
    }
  }

  function sendToFriend(friendId) {
    if (!token || sentIds.has(friendId)) return;
    setSendingId(friendId);
    const n = selected?.count || 0;
    sendPush(
      friendId,
      `${myName || "A friend"} shared a map`,
      `${selected?.emoji || "📍"} ${finalTitle} · ${n} ${unit(n)}`,
      `/m/${token}`,
      { kind: "map_shared", data: { token } }
    );
    setSentIds((prev) => new Set([...prev, friendId]));
    setSendingId(null);
    showToast?.("Sent");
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
          title: finalTitle,
          text: `${finalTitle} on Flanit`,
          url: shareUrl,
        });
      } catch {
        // cancelled
      }
    } else {
      copyLink();
    }
  }

  const needsPick = source?.from === "pick" && !chosenList;

  return createPortal(
    <div
      className="fixed inset-0 z-[3300] flex items-end justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Share map"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            {needsPick ? "Which list?" : "Share map"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 active:scale-95"
          >
            <X size={18} />
          </button>
        </div>

        {needsPick ? (
          pickLists === null ? (
            <p className="text-sm text-neutral-500">Loading your lists…</p>
          ) : (
            <div className="space-y-2">
              {pickLists.map((l) => {
                const n = (l.ids || []).length;
                return (
                  <button
                    key={String(l.key)}
                    type="button"
                    disabled={n === 0}
                    onClick={() => setChosenList(l)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-neutral-100 bg-white px-4 py-3 text-left active:scale-[0.99] transition disabled:opacity-40"
                  >
                    <span className="text-lg">{l.emoji || "📍"}</span>
                    <span className="flex-1 min-w-0 truncate text-sm font-medium text-neutral-800">
                      {l.name}
                    </span>
                    <span className="text-xs text-neutral-500">
                      {n === 0
                        ? "Empty"
                        : `${n} ${
                            l.key === "spots"
                              ? n === 1
                                ? "spot"
                                : "spots"
                              : n === 1
                              ? "place"
                              : "places"
                          }`}
                    </span>
                  </button>
                );
              })}
            </div>
          )
        ) : !selected ? (
          <p className="text-sm text-neutral-500">Nothing to share yet.</p>
        ) : !token ? (
          <>
            {options.length > 1 && (
              <div className="mb-4 space-y-2">
                {options.map((o) => {
                  const on = o.id === selected.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSelectedId(o.id)}
                      className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                        on
                          ? "border-[#455d3b] bg-[#edf2eb]"
                          : "border-neutral-200 bg-white"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          on
                            ? "border-[#455d3b] bg-[#455d3b] text-white"
                            : "border-neutral-300"
                        }`}
                      >
                        {on && <Check size={12} />}
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-neutral-800">
                          {o.live
                            ? `The whole list (${o.count})`
                            : `Just these ${o.count}`}
                        </span>
                        <span className="block text-xs text-neutral-500">
                          {o.live
                            ? "Stays up to date as you add places"
                            : "As they are now"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selected.live ? (
              <p className="mb-3 text-sm text-neutral-800">
                <span className="mr-1">{selected.emoji}</span>
                <span className="font-medium">{selected.title}</span>
                <span className="block text-xs text-neutral-500">
                  {selected.count} {unit(selected.count)} ·
                  stays up to date as you add {isSpots ? "spots" : "places"}
                </span>
              </p>
            ) : (
              <label className="mb-3 block">
                <span className="mb-1 block text-xs text-neutral-500">Name</span>
                <input
                  type="text"
                  value={title}
                  maxLength={80}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm text-neutral-800 outline-none focus:border-[#455d3b]"
                />
              </label>
            )}

            {thumbs.length > 0 && (
              <div className="mb-4 flex items-center gap-2">
                {thumbs.map((v) =>
                  thumbSrc(v) ? (
                    <img
                      key={v.id}
                      src={thumbSrc(v)}
                      alt={v.name}
                      className="h-12 w-12 rounded-xl object-cover bg-neutral-100"
                    />
                  ) : (
                    <span
                      key={v.id}
                      className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#edf2eb] text-[10px] text-[#455d3b] text-center leading-tight px-1"
                    >
                      {v.name.slice(0, 14)}
                    </span>
                  )
                )}
                {selected.count > thumbs.length && (
                  <span className="text-xs text-neutral-500">
                    +{selected.count - thumbs.length} more
                  </span>
                )}
              </div>
            )}

            {selected.empty ? (
              <p className="mb-3 text-sm text-neutral-600">
                Nothing on screen to share. Move the map or change the filters.
              </p>
            ) : selected.tooMany ? (
              <p className="mb-3 text-sm text-neutral-600">
                That's {selected.count} places. Zoom in or filter to{" "}
                {SHARE_MAP_MAX} or fewer to share them.
              </p>
            ) : null}

            <button
              type="button"
              onClick={createLink}
              disabled={creating || selected.empty || selected.tooMany}
              className="w-full rounded-2xl bg-[#455d3b] py-3.5 font-medium text-white active:scale-[0.98] transition disabled:bg-neutral-300"
            >
              {creating ? "Creating…" : "Create link"}
            </button>
          </>
        ) : (
          <>
            <p className="mb-4 text-sm text-neutral-800">
              <span className="mr-1">{selected.emoji}</span>
              <span className="font-medium">{finalTitle}</span>
              <span className="block text-xs text-neutral-500">
                Link ready · {selected.count} {unit(selected.count)}
                {selected.live ? " · stays up to date" : ""}
              </span>
            </p>

            {friends.length > 0 && (
              <>
                <p className="mb-2 text-sm font-semibold text-neutral-800">
                  Send to Flanit friends
                </p>
                <div className="mb-5 space-y-2">
                  {friends.map((f) => {
                    const name =
                      f.display_name?.trim() ||
                      (f.username ? `@${f.username}` : "Friend");
                    const sent = sentIds.has(f.id);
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
                          disabled={sent || sendingId === f.id}
                          onClick={() => sendToFriend(f.id)}
                          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium disabled:opacity-70 ${
                            sent
                              ? "bg-neutral-100 text-neutral-400"
                              : "bg-[#455d3b] text-white active:scale-95"
                          }`}
                        >
                          {sent ? "Sent ✓" : "Send"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <p className="mb-2 text-sm font-semibold text-neutral-800">
              Anyone else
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
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
