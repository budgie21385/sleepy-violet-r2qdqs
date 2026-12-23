// Per-link social previews for shared routes (/v /s /u). Crawlers (WhatsApp,
// Messenger, iMessage, Slack, Facebook, Twitter…) don't run JS, so they only
// read the served HTML's meta tags. This function fetches the venue / session /
// profile, rewrites the Open Graph + Twitter tags in index.html to match, and
// returns the page — the React app then boots as normal for real users.
//
// Robust by design: any failure falls back to the branded default tags already
// in index.html, so a share link never breaks.
//
// Wired via vercel.json rewrites:
//   /v/:id     -> /api/share?type=venue&id=:id
//   /s/:id     -> /api/share?type=session&id=:id
//   /u/:handle -> /api/share?type=profile&handle=:handle
//   /m/:token  -> /api/share?type=map&token=:token   (shared maps, Dec 14)

const SUPABASE_URL =
  process.env.REACT_APP_SUPABASE_URL || process.env.SUPABASE_URL || "";
const ANON =
  process.env.REACT_APP_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "";

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sb(path, opts = {}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
}

export default async function handler(req, res) {
  const host = req.headers.host || "flanit.co";
  const origin = `https://${host}`;
  const { type, id, handle, token } = req.query || {};

  // Branded defaults (match the tags already in index.html).
  let title = "Discover your city with friends";
  let description = "Discover together, check in, collect the memories. Flanit is you and your friends, unfiltered. No ads, no doomscroll.";
  let image = `${origin}/og-default.png`;
  let url = origin;

  try {
    if (type === "venue" && id) {
      const r = await sb("rpc/get_public_venue", {
        method: "POST",
        body: JSON.stringify({ p_venue_id: Number(id) }),
      });
      const rows = await r.json();
      const v = Array.isArray(rows) ? rows[0] : rows;
      if (v && v.name) {
        title = `Check out ${v.name} on Flanit`;
        const bits = [v.type, v.suburb].filter(Boolean).join(" · ");
        description = bits
          ? `${bits}. See photos, hours and directions.`
          : "See photos, hours and directions.";
        const cdn = Array.isArray(v.image_cdn_urls) ? v.image_cdn_urls[0] : null;
        const proxied =
          Array.isArray(v.image_urls) && v.image_urls[0]
            ? `${origin}/api/place-photo?url=${encodeURIComponent(v.image_urls[0])}`
            : null;
        image = cdn || proxied || image;
        url = `${origin}/v/${id}`;
      }
    } else if (type === "session" && id) {
      const r = await sb(`match_sessions?id=eq.${id}&select=name,mode,host_user_id`);
      const s = (await r.json())[0];
      if (s) {
        let hostName = "A friend";
        try {
          const hr = await sb(
            `profiles?id=eq.${s.host_user_id}&select=display_name,username`
          );
          const hp = (await hr.json())[0];
          if (hp)
            hostName =
              (hp.display_name && hp.display_name.trim()) ||
              (hp.username ? `@${hp.username}` : hostName);
        } catch (e) {
          /* keep default host name */
        }
        if (s.mode === "curated") {
          title = `${hostName} sent you a shortlist`;
          description = "Vote on the shortlist and help decide where you're going.";
          image = `${origin}/og-shortlist.png`;
        } else {
          title = `Join ${hostName}'s session on Flanit`;
          description = "Right now — swipe together and see what you match on.";
          image = `${origin}/og-rightnow.png`;
        }
        url = `${origin}/s/${id}`;
      }
    } else if (type === "profile" && handle) {
      const clean = String(handle).replace(/^@/, "");
      const r = await sb(
        `profiles?username=ilike.${encodeURIComponent(clean)}&select=display_name,username`
      );
      const p = (await r.json())[0];
      const name = p
        ? (p.display_name && p.display_name.trim()) || `@${p.username}`
        : `@${clean}`;
      title = `${name} invited you to Flanit`;
      description = "Discover together, check in, collect the memories. Flanit is you and your friends, unfiltered. No ads, no doomscroll.";
      image = `${origin}/og-invite.png`;
      url = `${origin}/u/@${clean}`;
    } else if (type === "map" && token) {
      // Shared map (Dec 14): "Coffee in Fitzroy · Mark shared 8 places".
      // get_shared_map is anon-callable; the first place's photo is the
      // preview image. og:url is the /m/ page itself (Messenger taps go there).
      url = `${origin}/m/${token}`;
      title = "A map of places on Flanit";
      description = "Places a friend shared with you on Flanit.";
      const r = await sb("rpc/get_shared_map", {
        method: "POST",
        body: JSON.stringify({ p_token: String(token) }),
      });
      const m = await r.json();
      if (m && m.title && !m.revoked) {
        const n = Array.isArray(m.venues) ? m.venues.length : 0;
        const who = (m.owner_name || "A friend").split(" ")[0];
        title = `${m.emoji ? m.emoji + " " : ""}${m.title}`;
        description = `${who} shared ${n} ${n === 1 ? "place" : "places"} on Flanit.`;
        const first = (m.venues || []).find((v) => v.primary_image);
        if (first) {
          image = `${origin}/api/place-photo?url=${encodeURIComponent(first.primary_image)}`;
        }
      }
    } else if (type === "collect" && token) {
      // Collect link (July 25): og:url MUST be the /c/ page itself —
      // Messenger sends preview-card taps to og:url, and the old static
      // homepage value hijacked every tap. resolve_collect_link is
      // anon-callable, so crawlers get real context too.
      url = `${origin}/c/${token}`;
      title = "Add your photos 📸";
      description = "No app, no account — just pick your photos.";
      image = `${origin}/og-collect.png`;
      const r = await sb("rpc/resolve_collect_link", {
        method: "POST",
        body: JSON.stringify({ p_token: String(token) }),
      });
      const rows = await r.json();
      const c = Array.isArray(rows) ? rows[0] : null;
      if (c && c.owner_name) {
        // Event name leads; venue is the fallback (mirrors the landing).
        title = `Add your photos from ${c.label || c.venue_name} 📸`;
        description = `${c.owner_name} is collecting everyone's photos${
          c.label ? ` · ${c.venue_name}` : ""
        } — no app, no account needed.`;
      }
      // Before the plan starts the same link is an INVITE (Dec 23).
      const ir = await sb("rpc/get_plan_invite", {
        method: "POST",
        body: JSON.stringify({ p_token: String(token) }),
      });
      const inv = ir.ok ? await ir.json() : null;
      if (inv?.starts_at && new Date(inv.starts_at).getTime() > Date.now()) {
        const when = new Date(inv.starts_at).toLocaleString("en-AU", {
          timeZone: "Australia/Melbourne",
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        });
        title = `${inv.host_name} invited you to ${
          inv.label || inv.venue_name || "a plan"
        }`;
        description = `${when}${inv.venue_name ? ` · ${inv.venue_name}` : ""}${
          inv.ask_rsvps ? ". Tap to reply, no app needed." : ""
        }`;
        if (inv.has_design) {
          image = `${origin}/api/invite-image?token=${encodeURIComponent(token)}`;
        }
      }
    }
  } catch (e) {
    // fall through to branded defaults
  }

  // Grab the built index.html and swap the preview tags.
  let html;
  try {
    const resp = await fetch(`${origin}/index.html`);
    html = await resp.text();
  } catch (e) {
    // Last resort: bounce to the app so the link still works.
    res.setHeader("Location", url);
    res.status(302).end();
    return;
  }

  html = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(
      /(<meta name="description" content=")[^"]*(">)/,
      `$1${esc(description)}$2`
    )
    .replace(
      /(<meta property="og:title" content=")[^"]*(">)/,
      `$1${esc(title)}$2`
    )
    .replace(
      /(<meta property="og:description" content=")[^"]*(">)/,
      `$1${esc(description)}$2`
    )
    .replace(
      /(<meta property="og:image" content=")[^"]*(">)/,
      `$1${esc(image)}$2`
    )
    .replace(/(<meta property="og:url" content=")[^"]*(">)/, `$1${esc(url)}$2`)
    .replace(
      /(<meta name="twitter:title" content=")[^"]*(">)/,
      `$1${esc(title)}$2`
    )
    .replace(
      /(<meta name="twitter:description" content=")[^"]*(">)/,
      `$1${esc(description)}$2`
    )
    .replace(
      /(<meta name="twitter:image" content=")[^"]*(">)/,
      `$1${esc(image)}$2`
    );

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  // NO stale-while-revalidate (Oct 15): browsers served guests a day-old
  // shell pointing at bundle hashes purged by newer deploys — white screen
  // on /s/ links until a hard refresh. The shell must never outlive a
  // deploy; the edge may cache briefly (purged on deploy anyway).
  res.setHeader(
    "Cache-Control",
    "public, max-age=0, must-revalidate, s-maxage=300"
  );
  res.status(200).send(html);
}
