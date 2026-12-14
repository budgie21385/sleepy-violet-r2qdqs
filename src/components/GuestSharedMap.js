// GUEST SHARED MAP (Mark, Dec 14, 2026): what someone NOT on Flanit sees
// when they open a shared map link (flanit.co/m/<token>). The anon gate's
// third door (01-context "two populations": the link IS their channel),
// next to /s/ and /c/. Same idea as the member map, cut down: the places on
// a map + a list, no tabs, no +. Tapping a place opens its public card
// (/v/<id>). The bar at the bottom is the way in: sign up, and App.js lands
// them on the full map with these places (the token waits in localStorage).
import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import { supabase } from "../supabaseClient";

const PIN = L.divIcon({
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#455d3b;border:2.5px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3)"></div>',
  className: "",
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function FitToPins({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView(points[0], 15);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [28, 28] });
  }, [map, points]);
  return null;
}

function thumbSrc(v) {
  const u = v?.primary_image;
  return u ? `/api/place-photo?url=${encodeURIComponent(u)}` : null;
}

export function GuestSharedMap({ token, onSignUp }) {
  const [state, setState] = useState({ loading: true, map: null });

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
  const venues = useMemo(() => (map?.venues || []), [map]);
  const points = useMemo(
    () =>
      venues
        .map((v) => [Number(v.latitude), Number(v.longitude)])
        .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)),
    [venues]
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
  const n = venues.length;

  return (
    <div className="fixed inset-0 flex flex-col bg-[#fdf6f0] text-[#111111]">
      <div className="bg-white border-b border-neutral-100 px-4 pt-[calc(0.9rem+env(safe-area-inset-top))] pb-3">
        <p className="text-xs text-neutral-500">
          From {ownerFirst} · {n} {n === 1 ? "place" : "places"}
        </p>
        <h1 className="mt-0.5 text-xl font-semibold tracking-tight truncate">
          <span className="mr-1.5">{map.emoji || "📍"}</span>
          {map.title}
        </h1>
      </div>

      <div className="h-[38vh] shrink-0 border-b border-neutral-100">
        <MapContainer
          center={points[0] || [-37.8136, 144.9631]}
          zoom={13}
          zoomControl={false}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_2i1k_1_fe5697f3857f77adc7cfbe45"
          />
          <FitToPins points={points} />
          {venues.map((v) => (
            <Marker
              key={v.id}
              position={[Number(v.latitude), Number(v.longitude)]}
              icon={PIN}
              eventHandlers={{
                click: () =>
                  document
                    .getElementById(`shared-place-${v.id}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "center" }),
              }}
            />
          ))}
        </MapContainer>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3">
        {n === 0 ? (
          <p className="mt-6 text-center text-sm text-neutral-500">
            No places on this map yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {venues.map((v) => (
              <li key={v.id} id={`shared-place-${v.id}`}>
                <a
                  href={`/v/${v.id}`}
                  className="flex items-center gap-3 rounded-2xl bg-white border border-neutral-100 p-2.5 active:scale-[0.99] transition"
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
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white border-t border-neutral-100 px-4 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))]">
        <p className="mb-2 text-center text-xs text-neutral-600">
          Sign up to save these or pick one with friends
        </p>
        <button
          type="button"
          onClick={onSignUp}
          className="w-full rounded-2xl bg-[#455d3b] py-3.5 font-medium text-white active:scale-[0.98] transition"
        >
          Sign up
        </button>
      </div>
    </div>
  );
}
