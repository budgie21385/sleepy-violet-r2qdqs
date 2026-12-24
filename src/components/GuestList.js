// THE GUEST LIST (Dec 23, plan brief stage 5; layout from the design chat's
// notes). The people screen of a plan that asks for RSVPs: the count, the
// plan's ONE link, who replied by link (by the name they typed: people
// without the app are always shown as such, next to the link), who's on
// Flanit, and "+ add friends". Data and actions stay in CheckinThreadSheet.
// (Dec 24: on a card wearing a look it wears the look too. The classes
// come from PlanSkins; with no look they are the ones it always had.)
import { useState } from "react";
import { FriendAvatar } from "./FriendAvatar";
import { planSkin, ReplyChip } from "./PlanSkins";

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
  look = null, // the card's album look, if any
}) {
  const s = planSkin(look);
  const line = (i) => `${s.gRow} ${i > 0 ? s.gRule : ""}`;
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
    <div className={s.gWrap}>
      <p className={s.gHead}>{s.words("guest list")}</p>
      <p className={s.gCount}>{counts}</p>

      {link && (
        <div className={s.gLink}>
          {qr && (
            <img
              src={qr}
              alt="QR code for the invite link"
              className={s.gQr}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className={s.gLinkTitle}>{s.words("Invite link")}</p>
            <p className={s.gLinkText}>
              For anyone not on Flanit. You send it. They reply with their name.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onCopy}
                className={s.gBtn}
              >
                Copy invite link
              </button>
              <button
                type="button"
                onClick={onShare}
                className={s.gBtn2}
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
          className={s.gMake}
        >
          {linkBusy ? "One sec…" : "Make an invite link"}
        </button>
      )}

      {byLink.length > 0 && (
        <>
          <p className={s.gLabel}>Replied by link · {byLink.length}</p>
          <div className={s.gBox}>
            {byLink.map((r, i) => (
              <div key={r.user_id} className={line(i)}>
                <span className={s.gInitial}>
                  {(r.name || "?")[0].toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={s.gName}>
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
                        arm === r.user_id ? "text-[#b3261e]" : s.gQuiet
                      }`}
                    >
                      {arm === r.user_id ? "Really remove?" : "Remove"}
                    </button>
                  )}
                </span>
                <ReplyChip reply={r.reply} look={look} />
              </div>
            ))}
          </div>
        </>
      )}

      {members.length > 0 && (
        <>
          <p className={s.gLabel}>On Flanit · {members.length}</p>
          <div className={s.gBox}>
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
                      <span className={s.gName}>
                        {p?.display_name || p?.username || "Someone"}
                      </span>
                      {(id === hostId || me) && (
                        <span className={s.gSub}>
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
                        leaveArm ? "text-[#b3261e]" : s.gQuiet
                      }`}
                    >
                      {leaving ? "Leaving…" : leaveArm ? "Really leave?" : "Leave"}
                    </button>
                  )}
                  <ReplyChip reply={reply} look={look} />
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
          className={s.gAdd}
        >
          {adding ? "Close friends" : "+ add friends"}
        </button>
      )}
    </div>
  );
}
