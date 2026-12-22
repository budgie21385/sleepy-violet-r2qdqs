// GUEST SHARED MAP (Mark, Dec 14, 2026): what someone NOT on Flanit sees
// when they open a shared map link (flanit.co/m/<token>). The anon gate's
// third door (01-context "two populations": the link IS their channel),
// next to /s/ and /c/.
//
// v2 (same day, Mark: "not loving the landing... it opens the venue as a new
// page, that should be a modal... kind of a hybrid map/list view"): laid out
// like the member map. Full-screen map first, the from-chip on top, a List
// button that flips to the list and back, and a place opens as a card OVER
// the map (the same card a shared /v/ link shows; ✕ or Back closes it).
// The bar at the bottom is the way in: sign up, and App.js lands them on the
// full map with these places (the token waits in localStorage).
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import { List, Map as MapIcon, X } from "lucide-react";
import { supabase } from "../supabaseClient";
import { createSpotIcon } from "../lib/spotIcon";
import { spotCategory } from "./SpotSheet";
import { NoLeafletPrefix } from "./MapCredit";
import { PublicVenueCard } from "./PublicVenuePage";

// The dot is small but the tap area is 44px (Dec 23, Mark on iPhone: tapping
// a pin didn't open it).
const HIT = 44;
const pinIcon = (on) =>
  L.divIcon({
    html: `<div style="width:${HIT}px;height:${HIT}px;display:flex;align-items:center;justify-content:center"><div style="box-sizing:border-box;width:${on ? 22 : 16}px;height:${on ? 22 : 16}px;border-radius:50%;background:#455d3b;border:${on ? 3 : 2.5}px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3)${on ? ",0 0 0 5px rgba(69,93,59,0.25)" : ""}"></div></div>`,
    className: "",
    iconSize: [HIT, HIT],
    iconAnchor: [HIT / 2, HIT / 2],
  });
const PIN = pinIcon(false);
const PIN_ON = pinIcon(true);
// A spot opened from a shared Spots map: what it is, where, how to get there.
function GuestSpotSheet({ spot, onClose, onSave }) {
  return createPortal(
    <div className="fixed inset-0 z-[3300] flex items-end justify-center bg-black/30" onClick={onClose}>
      <div
        role="dialog"
        aria-label={spot.title || "Spot"}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[80vh] overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-tight">{spot.title || "Spot"}</p>
            {spot.place_name && (
              <p className="mt-0.5 text-sm text-neutral-500">{spot.place_name}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100"
          >
            <X size={18} />
          </button>
        </div>
        {spot.details && (
          <p className="mt-3 whitespace-pre-line text-sm text-neutral-800">{spot.details}</p>
        )}
        {spot.directions && (
          <div className="mt-3 rounded-2xl bg-[#f6f3ec] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
              How to get there
            </p>
            <p className="mt-1 whitespace-pre-line text-sm text-neutral-800">{spot.directions}</p>
          </div>
        )}
        <button
          type="button"
          onClick={onSave}
          className="mt-4 w-full rounded-2xl bg-[#455d3b] py-3 font-medium text-white active:scale-[0.98] transition"
        >
          Sign up to save it
        </button>
      </div>
    </div>,
    document.body
  );
}

// Frames the pins, and keeps the map the size of its box. Phone browsers
// can grow the page AFTER the map has measured itself without telling it
// (Dec 23, Mark's phone: the bottom half stayed grey), so we watch the box.
// It re-frames on a resize only until the person has touched the map.
function FitToPins({ points }) {
  const map = useMap();
  useEffect(() => {
    const box = map.getContainer();
    let touched = false;
    const onTouch = () => {
      touched = true;
    };
    const fit = () => {
      if (!points.length) return;
      if (points.length === 1) {
        map.setView(points[0], 15, { animate: false });
        return;
      }
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], animate: false });
    };
    const resize = () => {
      map.invalidateSize({ animate: false });
      if (!touched) fit();
    };
    resize();
    box.addEventListener("pointerdown", onTouch);
    box.addEventListener("wheel", onTouch, { passive: true });
    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(resize);
      ro.observe(box);
    }
    return () => {
      box.removeEventListener("pointerdown", onTouch);
      box.removeEventListener("wheel", onTouch);
      ro?.disconnect();
    };
  }, [map, points]);
  return null;
}

function thumbSrc(v) {
  const u = v?.primary_image;
  return u ? `/api/place-photo?url=${encodeURIComponent(u)}` : null;
}

// The place card as a sheet over the map. Portaled (rule 6), z 3300 (the
// sheets rung). Opening pushes a history entry so the phone's Back button
// closes the card instead of leaving the page; ✕ and the backdrop go Back.
function GuestPlaceSheet({ venueId, onClose, onSave }) {
  const [venue, setVenue] = useState(undefined); // undefined loading, null missing

  useEffect(() => {
    let cancelled = false;
    supabase
      .rpc("get_public_venue", { p_venue_id: Number(venueId) })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("get_public_venue failed:", error);
        setVenue(error ? null : (data && data[0]) || null);
      });
    return () => {
      cancelled = true;
    };
  }, [venueId]);

  useEffect(() => {
    window.history.pushState({ guestPlace: venueId }, "");
    const onPop = () => onClose();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // Once per opened place (the sheet is remounted for each one).
  }, [venueId]);

  const close = () => window.history.back();

  return createPortal(
    <div
      className="fixed inset-0 z-[3300] flex items-end justify-center bg-black/40"
      onClick={close}
    >
      <div
        role="dialog"
        aria-label={venue?.name || "Place"}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md max-h-[88vh] overflow-y-auto overscroll-contain rounded-t-3xl bg-white pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-neutral-700 shadow active:scale-95"
        >
          <X size={18} />
        </button>
        {venue === undefined && (
          <p className="py-16 text-center text-sm text-neutral-500">Loading…</p>
        )}
        {venue === null && (
          <p className="py-16 text-center text-sm text-neutral-600">
            This place isn't available.
          </p>
        )}
        {venue && (
          <>
            <PublicVenueCard
              venue={venue}
              bare
              heroClass="-mx-5 mb-5 h-[260px] rounded-none"
            />
            <div className="px-5">
              <button
                type="button"
                onClick={onSave}
                className="w-full rounded-2xl bg-[#455d3b] py-3.5 font-medium text-white active:scale-[0.98] transition"
              >
                Save
              </button>
              <p className="mt-2 text-center text-xs text-neutral-500">
                Saving asks you to sign up first
              </p>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

export function GuestSharedMap({ token, onSignUp }) {
  const [state, setState] = useState({ loading: true, map: null });
  const [listView, setListView] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [openSpot, setOpenSpot] = useState(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .rpc("get_shared_map", { p_token: token })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("get_shared_map failed:", error);
        setState({ loading: false, map: error ? null : data || null });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const map = state.map;
  const venues = useMemo(() => map?.venues || [], [map]);
  const spots = useMemo(() => map?.spots || [], [map]);
  const points = useMemo(
    () =>
      [
        ...venues.map((v) => [Number(v.latitude), Number(v.longitude)]),
        ...spots.map((sp) => [Number(sp.lat), Number(sp.lng)]),
      ].filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)),
    [venues, spots]
  );

  if (state.loading) {
    return (
      <div className="min-h-screen bg-[#fdf6f0] flex items-center justify-center text-sm text-neutral-500">
        Loading…
      </div>
    );
  }

  if (!map || map.revoked) {
    return (
      <div className="min-h-screen bg-[#fdf6f0] flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center border border-neutral-100">
          <p className="text-lg font-semibold">This map isn't shared any more</p>
          <p className="mt-2 text-sm text-neutral-600">
            Ask whoever sent it for a new link.
          </p>
          <a
            href="/"
            className="mt-5 inline-block rounded-full bg-[#455d3b] px-5 py-2.5 text-sm font-medium text-white"
          >
            Go to Flanit
          </a>
        </div>
      </div>
    );
  }

  const ownerFirst = (map.owner_name || "A friend").split(" ")[0];
  const n = venues.length + spots.length;

  return (
    <div className="fixed inset-0 flex flex-col bg-[#fdf6f0] text-[#111111]">
      <div className="relative flex-1 min-h-0">
        <MapContainer
          center={points[0] || [-37.8136, 144.9631]}
          zoom={13}
          zoomControl={false}
          style={{ height: "100%", width: "100%" }}
        >
          <NoLeafletPrefix />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_2i1k_1_fe5697f3857f77adc7cfbe45"
          />
          <FitToPins points={points} />
          {venues.map((v) => (
            <Marker
              key={v.id}
              position={[Number(v.latitude), Number(v.longitude)]}
              icon={openId === v.id ? PIN_ON : PIN}
              eventHandlers={{ click: () => setOpenId(v.id) }}
            />
          ))}
          {spots.map((sp) => (
            <Marker
              key={`spot-${sp.id}`}
              position={[Number(sp.lat), Number(sp.lng)]}
              icon={createSpotIcon(sp.category, HIT)}
              eventHandlers={{ click: () => setOpenSpot(sp) }}
            />
          ))}
        </MapContainer>

        {/* The list, over the map (the map stays put underneath). */}
        {listView && (
          <div className="absolute inset-0 z-[1050] overflow-y-auto overscroll-contain bg-[#fdf6f0] px-4 pt-[calc(6.5rem+env(safe-area-inset-top))] pb-4">
            {n === 0 ? (
              <p className="mt-6 text-center text-sm text-neutral-500">
                No places on this map yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {spots.map((sp) => (
                  <li key={`spot-${sp.id}`}>
                    <button
                      type="button"
                      onClick={() => setOpenSpot(sp)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white border border-neutral-100 p-2.5 text-left active:scale-[0.99] transition"
                    >
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#fbe3dc] text-xl">
                        {spotCategory(sp.category).emoji}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block truncate font-medium">{sp.title || "Spot"}</span>
                        <span className="block truncate text-xs text-neutral-500">
                          {sp.place_name || ""}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
                {venues.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(v.id)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white border border-neutral-100 p-2.5 text-left active:scale-[0.99] transition"
                    >
                      {thumbSrc(v) ? (
                        <img
                          src={thumbSrc(v)}
                          alt={v.name}
                          loading="lazy"
                          className="h-14 w-14 shrink-0 rounded-xl object-cover bg-neutral-100"
                        />
                      ) : (
                        <span className="h-14 w-14 shrink-0 rounded-xl bg-[#edf2eb]" />
                      )}
                      <span className="flex-1 min-w-0">
                        <span className="block truncate font-medium">{v.name}</span>
                        <span className="block truncate text-xs text-neutral-500">
                          {[v.type, v.suburb].filter(Boolean).join(" · ")}
                          {v.rating ? ` · ⭐ ${v.rating}` : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* The from-chip, like the member map's list chip. */}
        <div className="pointer-events-none absolute inset-x-0 top-[calc(0.9rem+env(safe-area-inset-top))] z-[1100] flex justify-center px-3">
          <div className="pointer-events-auto flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-neutral-100 bg-white/95 px-4 py-2 text-xs font-medium text-neutral-800 shadow-lg">
            <span>{map.emoji || "📍"}</span>
            <span className="truncate">{map.title}</span>
            <span className="shrink-0 text-neutral-500">
              · from {ownerFirst} · {n}
            </span>
          </div>
        </div>

        {/* Map ⇄ List, where the member map keeps its toggle. */}
        <button
          type="button"
          onClick={() => setListView((v) => !v)}
          aria-label={listView ? "Show the map" : "Show as a list"}
          className="absolute right-3 top-[calc(3.6rem+env(safe-area-inset-top))] z-[1100] flex items-center gap-1.5 rounded-full border border-neutral-100 bg-white/95 px-3.5 py-2 text-xs font-medium text-[#455d3b] shadow-lg active:scale-95 transition"
        >
          {listView ? <MapIcon size={14} /> : <List size={14} />}
          {listView ? "Map" : "List"}
        </button>
      </div>

      <div className="bg-white border-t border-neutral-100 px-4 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onSignUp}
          className="w-full rounded-2xl bg-[#455d3b] py-3.5 font-medium text-white active:scale-[0.98] transition"
        >
          Sign up to save or pick one
        </button>
      </div>

      {openSpot && (
        <GuestSpotSheet
          spot={openSpot}
          onClose={() => setOpenSpot(null)}
          onSave={() => {
            setOpenSpot(null);
            onSignUp();
          }}
        />
      )}
      {openId != null && (
        <GuestPlaceSheet
          venueId={openId}
          onClose={() => setOpenId(null)}
          onSave={() => {
            setOpenId(null);
            onSignUp();
          }}
        />
      )}
    </div>
  );
}
