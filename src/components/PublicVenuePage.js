// Standalone public venue card shown at flanit.co/v/<id> — what a shared card
// link opens. No login, no app chrome; fetches the venue via the
// get_public_venue SECURITY DEFINER RPC (so host-imported venues resolve for
// anyone), renders the same card pieces as the in-app sheet, and nudges the
// viewer into Flanit. Rendered standalone from index.js (the heavy app never
// mounts for this route).
import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import { MapPin } from "lucide-react";
import {
  VenueHeroCarousel,
  venueHasHero,
  VenueRating,
  VenueEditorial,
  VenueVibes,
  VenueAmenities,
  VenueReview,
  OpeningHours,
  OpenMapsButton,
} from "./VenueBits";
import { getMapsUrl } from "../lib/venueLogic";

export function PublicVenuePage({ venueId }) {
  const [venue, setVenue] = useState(undefined); // undefined = loading, null = not found
  // Who's looking? undefined = still asking, null = nobody (or a nameless anon
  // guest, which for CTA purposes is the same thing — they have no list to save
  // to). A real account gets the "open it / save it" pair instead of the pitch.
  // The app never mounts on this route, so this is the only session read here.
  const [signedIn, setSignedIn] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const u = data?.session?.user;
      setSignedIn(!!u?.id && !u.is_anonymous);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_public_venue", {
        p_venue_id: Number(venueId),
      });
      if (cancelled) return;
      if (error) {
        console.error("get_public_venue failed:", error);
        setVenue(null);
        return;
      }
      setVenue((data && data[0]) || null);
    })();
    return () => {
      cancelled = true;
    };
  }, [venueId]);

  return (
    <div className="min-h-screen bg-[#fdf6f0]">
      <div className="max-w-sm mx-auto p-4">
        <a
          href="/"
          className="inline-block mb-4 text-lg font-semibold tracking-tight text-[#455d3b]"
        >
          Flanit
        </a>

        {venue === undefined && (
          <p className="text-sm text-neutral-500 text-center py-16">Loading…</p>
        )}

        {venue === null && (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm border border-neutral-100">
            <p className="text-sm text-neutral-600">
              This place isn't available.
            </p>
            <a
              href="/"
              className="mt-4 inline-block rounded-2xl bg-[#455d3b] px-5 py-3 text-sm font-medium text-white"
            >
              Open Flanit
            </a>
          </div>
        )}

        {venue && (
          <>
            {/* PLAN BANNER (Aug 1) — the scheduler's share link carries the
                when (?when=<iso>), so people not on Flanit see the PLAN, not
                just the venue: "a time and date along with the business card"
                (Mark). No param = the plain venue card, unchanged. */}
            {(() => {
              let when = null;
              try {
                const raw = new URLSearchParams(window.location.search).get("when");
                if (raw) {
                  const d = new Date(raw);
                  if (!isNaN(d.getTime())) when = d;
                }
              } catch {}
              if (!when) return null;
              return (
                <div className="mb-4 rounded-2xl bg-[#edf2eb] border border-[#cdd9c6] px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#455d3b]">
                    We're going here
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-[#2f3f29]">
                    {when.toLocaleDateString("en-AU", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}{" "}
                    ·{" "}
                    {when.toLocaleTimeString("en-AU", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              );
            })()}
            <PublicVenueCard venue={venue} />

            {/* Carry the venue across so the other side opens THIS card rather
                than dumping them on whatever tab they were last on. ?save=1
                adds it to their list on arrival. Both render only once the
                session resolves — a CTA that changes under the thumb is worse
                than one that arrives a beat late. */}
            {signedIn === true && (
              <>
                <a
                  href={`/?v=${venueId}`}
                  className="mt-4 block w-full rounded-2xl bg-[#455d3b] py-3 text-center font-medium text-white"
                >
                  Open in Flanit
                </a>
                <a
                  href={`/?v=${venueId}&save=1`}
                  className="mt-2 block w-full rounded-2xl border border-[#cdd9c6] bg-[#edf2eb] py-3 text-center font-medium text-[#455d3b]"
                >
                  Save to my list
                </a>
              </>
            )}
            {signedIn === false && (
              <>
                <a
                  href={`/?v=${venueId}&save=1`}
                  className="mt-4 block w-full rounded-2xl bg-[#455d3b] py-3 text-center font-medium text-white"
                >
                  Save this place — get Flanit
                </a>
                <p className="mt-3 text-center text-xs text-neutral-500">
                  Shared from Flanit — find a place, together.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// THE CARD on its own (Dec 14): shared by the /v/ page above and the shared
// map's guest pop-up (GuestSharedMap), so a place looks the same wherever a
// stranger meets it. `bare` drops the outer card frame for use inside a
// sheet; heroClass sizes the photo.
export function PublicVenueCard({
  venue,
  bare = false,
  heroClass = "-mx-5 mb-5 h-[320px] rounded-none",
}) {
  return (
    <div
      className={`overflow-hidden bg-white p-5 ${
        bare ? "" : "rounded-[2rem] shadow-sm border border-neutral-100"
      } ${venueHasHero(venue) ? "pt-0" : ""}`}
    >
      <VenueHeroCarousel venue={venue} className={heroClass} />
      {/* Name fallback for venues with no photo (hero renders null). */}
      {!venue.image_urls?.length && !venue.primary_image && (
        <div className="mb-3">
          <h1 className="text-xl font-semibold leading-tight">{venue.name}</h1>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-neutral-500">
            <MapPin size={13} className="shrink-0" />
            {venue.type}
            {venue.suburb ? ` · ${venue.suburb}` : ""}
          </p>
        </div>
      )}
      <VenueRating venue={venue} />
      <OpeningHours venue={venue} />
      <VenueEditorial venue={venue} />
      <p className="text-sm leading-6 text-neutral-500">{venue.address}</p>
      <VenueVibes venue={venue} />
      <VenueAmenities venue={venue} />
      <VenueReview venue={venue} />
      <OpenMapsButton url={getMapsUrl(venue)} />
    </div>
  );
}
