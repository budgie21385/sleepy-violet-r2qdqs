// THE INVITE PAGE (Dec 23, plan brief stage 5; layout from the design chat's
// notes, Mark has seen the mock-ups). What someone WITHOUT the app sees on a
// plan's link: the design, who invited them, when and where, who's going,
// and three replies pinned to the bottom. The name is asked only when they
// reply. No logo anywhere. The app never messages these people.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Turnstile } from "@marsidev/react-turnstile";
import { Calendar, Check, MapPin } from "lucide-react";
import { supabase } from "../supabaseClient";
import { realName } from "../lib/names";
import { sendPush } from "../lib/push";
import { nameList, sendLinkReply, syncMemberCopy, takenReply } from "../lib/planLinks";
import { isDrawnInvite } from "../lib/invites";
import { DrawnInvite } from "./nightLooks";
import { ReplyChip } from "./PlanSkins";

// Same public site key as CollectScreen (bot gate on guest sign-in).
const TURNSTILE_SITE_KEY = "0x4AAAAAADTF1P7KXWBPldrU";

const REPLIES = [
  ["going", "i'm in"],
  ["maybe", "maybe"],
  ["cant", "can't"],
];
const RING = "shadow-[inset_0_0_0_1.5px_#1a3025]";
const LABEL =
  "fl-display text-base font-bold uppercase leading-none tracking-[0.1em] text-[#d64fd1]";

function whenLine(ts) {
  const d = new Date(ts);
  const day = d.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const time = d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
  return `${day} · ${time}`;
}

function Face({ person, size = 40 }) {
  const box = { width: size, height: size };
  if (person.avatar)
    return (
      <img src={person.avatar} alt="" style={box} className="shrink-0 rounded-full object-cover" />
    );
  return (
    <span
      style={{ ...box, fontSize: size * 0.4 }}
      className={`fl-display flex shrink-0 items-center justify-center rounded-full bg-white pt-[2px] font-bold ${RING}`}
    >
      {(person.name || "?")[0].toUpperCase()}
    </span>
  );
}

export function PlanInviteScreen({ token, invite, started, onReload }) {
  const [me, setMe] = useState(null); // { id, isAnon, name } | null
  const [mine, setMine] = useState(invite.mine || null);
  const [changing, setChanging] = useState(false);
  const [sheet, setSheet] = useState(null); // the reply being sent
  // "Is that you?" (Dec 24): this browser is new, but the name already
  // replied. { name, reply } while asking; notMe = they said no.
  const [taken, setTaken] = useState(null);
  const [notMe, setNotMe] = useState(false);
  const nameRef = useRef(null);
  const [name, setName] = useState("");
  const [captcha, setCaptcha] = useState(null);
  const captchaRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [designOk, setDesignOk] = useState(true);
  // An invite the app draws (Dec 24): the page asks which one, then draws
  // it here from what the plan already says. { kind, bg } | null.
  const [drawn, setDrawn] = useState(null);
  useEffect(() => {
    let off = false;
    fetch(`/api/invite-image?token=${encodeURIComponent(token)}&meta=1`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!off && m && isDrawnInvite(m.kind)) setDrawn({ kind: m.kind, bg: !!m.bg });
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [token]);

  useEffect(() => {
    setMine(invite.mine || null);
  }, [invite]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data?.session?.user;
      if (!user || cancelled) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const nm = realName(prof?.display_name) || "";
      setMe({ id: user.id, isAnon: !!user.is_anonymous, name: nm });
      setName((cur) => cur || nm);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const host = invite.host_name || "A friend";
  const title = invite.label || invite.venue_name || `${host}'s plan`;
  const people = invite.people || [];
  const going = people.filter((p) => p.reply === "going");
  const maybes = people.filter((p) => p.reply === "maybe").length;
  const cants = people.filter((p) => p.reply === "cant").length;
  const others = [
    maybes ? `${maybes} maybe` : "",
    cants ? `${cants} can't` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const asking = invite.ask_rsvps && !started;
  const firstName = (mine?.name || "").split(" ")[0];

  function pick(reply) {
    setError("");
    if (mine && mine.reply === reply) {
      setChanging(false);
      return;
    }
    // The name is known once they've replied, or from their own account.
    if (mine?.name || (me && !me.isAnon && me.name)) {
      send(reply, mine?.name || me.name);
      return;
    }
    setTaken(null);
    setNotMe(false);
    setSheet(reply);
  }

  async function send(reply, asName, same = false) {
    const nm = (asName || "").trim();
    if (!nm || busy) return;
    setBusy(true);
    setError("");
    try {
      let uid = me?.id;
      let isAnon = me ? me.isAnon : true;
      if (!uid) {
        if (!captcha) {
          setBusy(false);
          return;
        }
        const { data, error: inErr } = await supabase.auth.signInAnonymously({
          options: { captchaToken: captcha },
        });
        captchaRef.current?.reset();
        setCaptcha(null);
        if (inErr) throw inErr;
        uid = data?.user?.id;
        if (!uid) throw new Error("no user");
        await supabase.auth.getSession(); // settle the new session first
        setMe({ id: uid, isAnon: true, name: nm });
      }
      const { error: rErr } = await sendLinkReply(token, reply, nm, same);
      const before = takenReply(rErr);
      if (before) {
        setTaken({ name: nm, reply: before });
        setNotMe(false);
        setBusy(false);
        return;
      }
      if (rErr) throw rErr;
      // Same name on their photos later. Never touches a real account.
      if (isAnon) await supabase.rpc("set_guest_name", { p_name: nm });
      else await syncMemberCopy(uid, invite, reply);
      setMine({ name: nm, reply });
      setSheet(null);
      setChanging(false);
      const first = nm.split(" ")[0];
      sendPush(
        invite.host_id,
        reply === "going"
          ? `${first}'s in`
          : reply === "maybe"
          ? `${first} said maybe`
          : `${first} can't make it`,
        title,
        `/?night=${invite.activity_id}`
      );
      onReload?.();
    } catch (e) {
      console.error("Link reply failed:", e);
      const m = e?.message || "";
      setError(
        /plan_started/.test(m)
          ? "This has already started, so replies are closed."
          : /rsvps_off/.test(m)
          ? `${host} isn't taking replies any more.`
          : /link_inactive/.test(m)
          ? "This link was turned off. Ask for a new one."
          : "That didn't send. Try again."
      );
    }
    setBusy(false);
  }

  return (
    <div className="fl-body min-h-screen bg-[#fdfbf9] text-[#1a3025]">
      <div className={`mx-auto w-full max-w-md px-4 pt-4 ${asking ? "pb-44" : "pb-10"}`}>
        {drawn && (
          <div className="mb-5 overflow-hidden rounded-[18px] bg-[#1a3025]/5">
            <DrawnInvite
              kind={drawn.kind}
              plan={{
                name: invite.label,
                places: [invite.venue_name].filter(Boolean),
                ts: invite.starts_at,
                host: invite.host_name,
              }}
              photo={
                drawn.bg ? `/api/invite-image?token=${encodeURIComponent(token)}&bg=1` : null
              }
            />
          </div>
        )}
        {!drawn && invite.has_design && designOk && (
          // The host's own design, whole, at the shape it was saved.
          <img
            src={`/api/invite-image?token=${encodeURIComponent(token)}`}
            alt={`Invite for ${title}`}
            onError={() => setDesignOk(false)}
            className="mb-5 block w-full rounded-[18px] bg-[#1a3025]/5"
          />
        )}
        <div className="flex items-center gap-2">
          <Face person={{ name: host, avatar: invite.host_avatar }} size={24} />
          <p className="text-[13px]">
            {started ? `${host}'s plan` : `${host} invited you`}
          </p>
        </div>
        <h1 className="fl-gothic mt-2.5 break-words text-[44px] leading-[0.95]">{title}</h1>
        <p className="mt-3 flex items-center gap-2 text-[14px]">
          <Calendar size={16} className="shrink-0" />
          {whenLine(invite.starts_at)}
        </p>
        {(invite.venue_name || invite.place_line) && (
          <p className="mt-1.5 flex items-start gap-2 text-[14px]">
            <MapPin size={16} className="mt-[3px] shrink-0" />
            <span>
              {invite.venue_name && (
                <span className="font-bold underline underline-offset-2">
                  {invite.venue_name}
                </span>
              )}
              {invite.venue_name && invite.place_line ? ", " : ""}
              {invite.place_line}
            </span>
          </p>
        )}

        {invite.ask_rsvps && people.length > 0 && (
          <div className="mt-7">
            <p className={LABEL}>
              {started ? "Who said yes" : "Who's going"} · {going.length}
            </p>
            {mine ? (
              <div className="mt-3 overflow-hidden rounded-[18px] bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
                {people.map((p, i) => (
                  <div
                    key={`${p.name}-${i}`}
                    className={`flex items-center gap-3 px-3.5 py-2.5 ${
                      i > 0 ? "border-t-[1.5px] border-[#1a3025]/[0.12]" : ""
                    }`}
                  >
                    <Face person={p} />
                    <span className="min-w-0 flex-1">
                      <span className="fl-display block truncate text-base font-bold leading-tight">
                        {p.name}
                      </span>
                      {(p.host || p.you) && (
                        <span className="block text-[13px] leading-snug text-[#1a3025]/75">
                          {p.host ? "Host" : "You"}
                        </span>
                      )}
                    </span>
                    <ReplyChip reply={p.reply} />
                  </div>
                ))}
              </div>
            ) : (
              <>
                <p className="mt-2.5 text-[15px] leading-snug">
                  {nameList(going.map((p) => p.name))}
                </p>
                {others && (
                  <p className="mt-1 text-[13px] text-[#1a3025]/60">{others}</p>
                )}
              </>
            )}
          </div>
        )}

        {!started && invite.collect_photos && (mine || !invite.ask_rsvps) && (
          <div className="mt-7">
            <p className={LABEL}>On the day</p>
            <p className="mt-2.5 text-[15px] leading-snug">
              Come back to this link to add your photos to the album. No app
              needed.
            </p>
          </div>
        )}

        <p className="mt-10 text-center text-[12px] text-[#1a3025]/60">
          Made with Flanit ·{" "}
          <a href="/" className="underline underline-offset-2">
            get the app
          </a>
        </p>
      </div>

      {asking &&
        createPortal(
          <div
            className="fl-body fixed inset-x-0 bottom-0 z-[1000] border-t-[1.5px] border-[#1a3025]/[0.12] bg-[#fdfbf9] px-4 pt-3 text-[#1a3025]"
            style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}
          >
            <div className="mx-auto w-full max-w-md">
              {mine && !changing ? (
                <div className="flex items-center gap-3 py-1.5">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#90f972] ${RING}`}>
                    <Check size={20} strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="fl-display block truncate text-[17px] font-bold leading-tight">
                      {mine.reply === "going"
                        ? "You're in"
                        : mine.reply === "maybe"
                        ? "Maybe"
                        : "Can't make it"}
                      , {firstName}
                    </span>
                    <span className="block text-[13px] text-[#1a3025]/75">
                      {host} can see your reply.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setChanging(true)}
                    className="h-11 shrink-0 px-1 text-[14px] underline underline-offset-2"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <p className="fl-display mb-2 text-[17px] font-bold leading-tight">
                    Are you in?
                  </p>
                  <div className="flex gap-2">
                    {REPLIES.map(([val, txt]) => (
                      <button
                        key={val}
                        type="button"
                        disabled={busy}
                        onClick={() => pick(val)}
                        className={`fl-gothic h-[52px] flex-1 rounded-[13px] text-2xl leading-none transition active:scale-[0.98] disabled:opacity-50 ${
                          val === "going" ? "bg-[#90f972]" : `bg-white ${RING}`
                        }`}
                      >
                        {txt}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {error && !sheet && (
                <p role="alert" className="mt-2 text-[13px] text-[#b3261e]">
                  {error}
                </p>
              )}
            </div>
          </div>,
          document.body
        )}

      {sheet &&
        createPortal(
          <div className="fl-body fixed inset-0 z-[3300] text-[#1a3025]">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setSheet(null)}
              className="absolute inset-0 bg-[#1a3025]/45"
            />
            <form
              role="dialog"
              aria-label="Who's this?"
              onSubmit={(e) => {
                e.preventDefault();
                send(sheet, name);
              }}
              className="absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] max-w-md overflow-y-auto overscroll-contain rounded-t-[18px] bg-[#fdfbf9] px-5 pt-[18px]"
              style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
            >
              <div className="flex items-center justify-between">
                <p className="fl-gothic text-[36px] leading-none">
                  {taken ? "is that you?" : "who's this?"}
                </p>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSheet(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-90 transition"
                >
                  ✕
                </button>
              </div>
              {taken ? (
                <div aria-live="polite">
                  <p className="mt-2 text-[15px] leading-snug">
                    {taken.name}{" "}
                    {taken.reply === "going"
                      ? "has already said they're in."
                      : taken.reply === "maybe"
                      ? "has already said maybe."
                      : "has already said they can't make it."}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => send(sheet, taken.name, true)}
                    className="fl-gothic mt-4 h-[52px] w-full rounded-[13px] bg-[#90f972] text-2xl leading-none transition active:scale-[0.99] disabled:opacity-50"
                  >
                    {busy ? "one sec…" : "yes, that's me"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setTaken(null);
                      setNotMe(true);
                      setTimeout(() => nameRef.current?.focus(), 0);
                    }}
                    className={`fl-gothic mt-2 h-[52px] w-full rounded-[13px] bg-white text-2xl leading-none transition active:scale-[0.99] disabled:opacity-50 ${RING}`}
                  >
                    no, someone else
                  </button>
                  {error && (
                    <p role="alert" className="mt-2 text-[13px] text-[#b3261e]">
                      {error}
                    </p>
                  )}
                </div>
              ) : (
              <>
              <p className="mt-1 text-[14px] text-[#1a3025]/75">
                {notMe
                  ? `Add your last initial so ${host} can tell you apart.`
                  : `So ${host} knows who's coming.`}
              </p>
              <input
                ref={nameRef}
                autoFocus
                aria-label="Your name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                maxLength={40}
                className="mt-3.5 h-[52px] w-full rounded-[13px] border-[1.5px] border-[#1a3025] bg-white px-4 text-base placeholder:text-[#1a3025]/60 focus:outline-none"
              />
              {!me && (
                <div className="mt-3 flex justify-center empty:hidden">
                  <Turnstile
                    ref={captchaRef}
                    siteKey={TURNSTILE_SITE_KEY}
                    onSuccess={setCaptcha}
                    onExpire={() => setCaptcha(null)}
                    onError={() => setCaptcha(null)}
                    options={{ theme: "light", appearance: "interaction-only" }}
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={busy || !name.trim() || (!me && !captcha)}
                className="fl-gothic mt-3 h-[52px] w-full rounded-[13px] bg-[#90f972] text-2xl leading-none transition active:scale-[0.99] disabled:bg-[#1a3025]/[0.12] disabled:text-[#1a3025]/60"
              >
                {busy
                  ? "one sec…"
                  : `send · ${REPLIES.find(([v]) => v === sheet)?.[1] || ""}`}
              </button>
              {error && (
                <p role="alert" className="mt-2 text-[13px] text-[#b3261e]">
                  {error}
                </p>
              )}
              <p className="mt-3 text-center text-[12px] text-[#1a3025]/75">
                No account, no app. You can change your reply from this link.
              </p>
              </>
              )}
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
