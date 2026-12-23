// THE GUEST LIST (Dec 23, plan brief stage 5; layout from the design chat's
// notes). The people screen of a plan that asks for RSVPs: the count, the
// plan's ONE link, who replied by link (by the name they typed: people
// without the app are always shown as such, next to the link), who's on
// Flanit, and "+ add friends". Data and actions stay in CheckinThreadSheet.
import { useState } from "react";
import { FriendAvatar } from "./FriendAvatar";
import { ReplyChip } from "./PlanInviteScreen";

const LABEL =
  "fl-display mb-2 mt-5 text-base font-bold uppercase leading-none tracking-[0.1em] text-[#d64fd1]";
const BOX =
  "overflow-hidden rounded-[18px] bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]";
const line = (i) =>
  `flex items-center gap-3 px-3.5 py-2.5 ${
    i > 0 ? "border-t-[1.5px] border-[#1a3025]/[0.12]" : ""
  }`;

export function GuestList({
  line: counts,
  tally,
  linkReplies,
  profiles,
  hostId,
  userId,
  isHost,
  onOpenProfile,
  onRemove,
  link, // undefined = this person can't share one; null = loading; false = none
  qr,
  linkBusy,
  onMakeLink,
  onCopy,
  onShare,
  canLeave,
  leaving,
  leaveArm,
  onLeave,
  canAdd,
  adding,
  onToggleAdd,
}) {
  const [arm, setArm] = useState(null); // link reply about to be removed
  const inApp = [
    ...tally.going.map((id) => [id, "going"]),
    ...tally.maybe.map((id) => [id, "maybe"]),
    ...tally.cant.map((id) => [id, "cant"]),
    ...tally.waiting.map((id) => [id, null]),
  ];
  const known = new Set(inApp.map(([id]) => id));
  const extra = linkReplies.filter((r) => !known.has(r.user_id));
  const byLink = extra.filter((r) => !r.is_member);
  const members = [
    ...inApp,
    ...extra.filter((r) => r.is_member).map((r) => [r.user_id, r.reply]),
  ];

  return (
    <div className="fl-body text-[#1a3025]">
      <p className="fl-gothic text-[36px] leading-none">guest list</p>
      <p className="mt-1 text-[13px]">{counts}</p>

      {link && (
        <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-[#90f972] p-3">
          {qr && (
            <img
              src={qr}
              alt="QR code for the invite link"
              className="h-[84px] w-[84px] shrink-0 rounded-[10px] bg-white p-1"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="fl-display text-[17px] font-bold leading-tight">Invite link</p>
            <p className="mt-0.5 text-[12.5px] leading-snug">
              For anyone not on Flanit. You send it. They reply with their name.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onCopy}
                className="fl-display rounded-full bg-[#1a3025] px-3.5 pb-[7px] pt-[9px] text-[13px] font-bold leading-none text-white active:scale-95 transition"
              >
                Copy invite link
              </button>
              <button
                type="button"
                onClick={onShare}
                className="fl-display rounded-full px-3.5 pb-[7px] pt-[9px] text-[13px] font-bold leading-none shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-95 transition"
              >
                Share
              </button>
            </div>
          </div>
        </div>
      )}
      {link === false && (
        <button
          type="button"
          disabled={linkBusy}
          onClick={onMakeLink}
          className="fl-gothic lowercase mt-4 h-11 w-full rounded-[13px] bg-[#90f972] text-xl leading-none active:scale-[0.99] transition disabled:opacity-50"
        >
          {linkBusy ? "One sec…" : "Make an invite link"}
        </button>
      )}

      {byLink.length > 0 && (
        <>
          <p className={LABEL}>Replied by link · {byLink.length}</p>
          <div className={BOX}>
            {byLink.map((r, i) => (
              <div key={r.user_id} className={line(i)}>
                <span className="fl-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white pt-[2px] text-base font-bold shadow-[inset_0_0_0_1.5px_#1a3025]">
                  {(r.name || "?")[0].toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="fl-display block truncate text-base font-bold leading-tight">
                    {r.name}
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        if (arm !== r.user_id) return setArm(r.user_id);
                        setArm(null);
                        onRemove(r.user_id);
                      }}
                      className={`text-[13px] underline underline-offset-2 ${
                        arm === r.user_id ? "text-[#b3261e]" : "text-[#1a3025]/75"
                      }`}
                    >
                      {arm === r.user_id ? "Really remove?" : "Remove"}
                    </button>
                  )}
                </span>
                <ReplyChip reply={r.reply} />
              </div>
            ))}
          </div>
        </>
      )}

      {members.length > 0 && (
        <>
          <p className={LABEL}>On Flanit · {members.length}</p>
          <div className={BOX}>
            {members.map(([id, reply], i) => {
              const p = profiles[id];
              const me = id === userId;
              return (
                <div key={id} className={line(i)}>
                  <button
                    type="button"
                    disabled={me}
                    onClick={() => onOpenProfile?.(id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <FriendAvatar profile={p} />
                    <span className="min-w-0 flex-1">
                      <span className="fl-display block truncate text-base font-bold leading-tight">
                        {p?.display_name || p?.username || "Someone"}
                      </span>
                      {(id === hostId || me) && (
                        <span className="block text-[13px] leading-snug text-[#1a3025]/75">
                          {[id === hostId ? "Host" : "", me ? "You" : ""]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </span>
                  </button>
                  {me && id !== hostId && canLeave && (
                    <button
                      type="button"
                      disabled={leaving}
                      onClick={onLeave}
                      className={`shrink-0 text-[13px] underline underline-offset-2 disabled:opacity-50 ${
                        leaveArm ? "text-[#b3261e]" : "text-[#1a3025]/75"
                      }`}
                    >
                      {leaving ? "Leaving…" : leaveArm ? "Really leave?" : "Leave"}
                    </button>
                  )}
                  <ReplyChip reply={reply} />
                </div>
              );
            })}
          </div>
        </>
      )}

      {canAdd && (
        <button
          type="button"
          aria-expanded={adding}
          onClick={onToggleAdd}
          className="fl-gothic lowercase mt-5 h-[52px] w-full rounded-[13px] bg-white text-2xl leading-none shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-[0.99] transition"
        >
          {adding ? "Close friends" : "+ add friends"}
        </button>
      )}
    </div>
  );
}
