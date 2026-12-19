// SPOT FORM (Sep 6, 2026) — add a spot to the friend knowledge layer.
// Mark's sketch: Cat → Where is it → How to get there → images. One shared
// form; the category only flavors the details placeholder (per-category
// forms deferred until a category needs a real extra field). Where = place
// search (venue coords come free) or plain text + the map centre as the
// pin — a parking area isn't a venue and never should be.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Search, Camera, MapPin } from "lucide-react";
import { supabase } from "../supabaseClient";
import { searchPlaces, callAddVenueApi } from "../lib/venueSearch";
import { uploadSpotPhoto, deleteSpotPhotos } from "../lib/photos";
import { SPOT_CATEGORIES } from "./SpotSheet";

const DETAIL_HINTS = {
  toilet: "Code or key needed? Accessible?",
  study: "Wifi and power? How long can you sit?",
  parking: "Free? Time limit?",
  other: "Anything worth knowing",
};

export function SpotForm({ userId, mapCenter, onClose, onCreated, showToast }) {
  const [category, setCategory] = useState("toilet");
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState([]); // [{key, kind:'db'|'google', ...}]
  // picked: {name, venueId|null, lat, lng} — a real pin, however it was found
  const [picked, setPicked] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [directions, setDirections] = useState("");
  const [details, setDetails] = useState("");
  const [files, setFiles] = useState([]); // File[]
  const [previews, setPreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const seq = useRef(0);
  const fileRef = useRef(null);

  // REAL places search (Sep 6, Mark: "we need to be able to pin it to the
  // map") — the app's venues first, Google behind them for anywhere we've
  // never heard of. A Google pick fetches details for coordinates WITHOUT
  // minting a venue row: a toilet's anchor isn't a venue.
  useEffect(() => {
    if (picked) return;
    const term = placeQuery.trim();
    if (term.length < 2) {
      setPlaceResults([]);
      return;
    }
    const mySeq = ++seq.current;
    const timer = setTimeout(async () => {
      const res = await searchPlaces(term, userId).catch(() => null);
      if (mySeq !== seq.current || !res) return;
      setPlaceResults([
        ...res.venues.slice(0, 4).map((v) => ({
          key: `db_${v.id}`,
          kind: "db",
          name: v.name,
          sub: v.suburb || "",
          venue: v,
        })),
        ...res.google.slice(0, 4).map((r) => ({
          key: `g_${r.place_id}`,
          kind: "google",
          name: r.name,
          sub: r.address || "",
          place_id: r.place_id,
        })),
      ]);
    }, 300);
    return () => clearTimeout(timer);
  }, [placeQuery, picked, userId]);

  async function pickResult(r) {
    if (r.kind === "db") {
      // Guard null coords: Number(null) is 0, which is "finite" and would
      // pin the spot at 0,0 in the Atlantic. NaN falls through to mapCenter.
      setPicked({
        name: r.venue.name,
        venueId: r.venue.id,
        lat: r.venue.latitude == null ? NaN : Number(r.venue.latitude),
        lng: r.venue.longitude == null ? NaN : Number(r.venue.longitude),
      });
      return;
    }
    setResolving(true);
    try {
      const { card } = await callAddVenueApi({
        action: "details",
        placeId: r.place_id,
      });
      setPicked({
        name: card.name || r.name,
        venueId: null,
        lat: Number(card.lat),
        lng: Number(card.lng),
      });
    } catch (e) {
      console.error("Spot place details failed:", e);
      showToast?.("Couldn't load that place");
    } finally {
      setResolving(false);
    }
  }

  function addFiles(list) {
    const next = Array.from(list || []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (next.length === 0) return;
    setFiles((prev) => [...prev, ...next].slice(0, 4));
    setPreviews((prev) =>
      [...prev, ...next.map((f) => URL.createObjectURL(f))].slice(0, 4)
    );
  }

  const canSave = !!picked;

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    const uploaded = [];
    try {
      for (const f of files) {
        uploaded.push(await uploadSpotPhoto(userId, f));
      }
      const placeName = picked.name;
      const catLabel = SPOT_CATEGORIES[category]?.label || "Spot";
      const lat = Number.isFinite(picked.lat) ? picked.lat : mapCenter?.lat;
      const lng = Number.isFinite(picked.lng) ? picked.lng : mapCenter?.lng;
      const { data, error } = await supabase
        .from("spots")
        .insert({
          user_id: userId,
          category,
          title: `${catLabel} at ${placeName}`,
          place_name: placeName,
          venue_id: picked.venueId || null,
          lat: Number.isFinite(lat) ? lat : null,
          lng: Number.isFinite(lng) ? lng : null,
          directions: directions.trim() || null,
          details: details.trim() || null,
          photo_paths: uploaded,
        })
        .select("*")
        .single();
      if (error) throw error;
      showToast?.("Spot added. Your friends can see it now");
      onCreated?.(data);
      onClose();
    } catch (e) {
      console.error("Spot save failed:", e);
      await deleteSpotPhotos(uploaded);
      // Surface the real reason — field-debuggable from a phone (Oct 9:
      // saves failing in prod with no console in reach).
      const why = e?.message || e?.error_description || "";
      showToast?.(
        why ? `Couldn't save: ${why.slice(0, 80)}` : "Couldn't save that spot"
      );
      setSaving(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[3300]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-[#1a3025]/45"
      />
      <div className="absolute left-0 right-0 bottom-0 max-h-[90%] flex flex-col fl-body rounded-t-[18px] bg-[#fdfbf9] text-[#1a3025] shadow-[0_-10px_40px_rgba(26,48,37,0.25)]">
        <div className="px-5 pt-3 pb-2">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#1a3025]/20" />
          <div className="flex items-center justify-between">
            <h2 className="fl-display text-[26px] font-black leading-none tracking-[-0.02em]">Add a spot</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-90 transition"
            >
              <X size={13} strokeWidth={2} />
            </button>
          </div>
          <p className="mt-1.5 text-[13px] leading-snug text-[#1a3025]/75">
            Visible to your friends. If they save it, their friends too.
          </p>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-6">
          <p className="mt-4 fl-display block text-sm font-bold leading-none text-[#1a3025]">What is it?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(SPOT_CATEGORIES)
              .filter(([k]) => k !== "other")
              .concat([["other", SPOT_CATEGORIES.other]])
              .map(([key, c]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`fl-display flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold leading-none transition ${
                    category === key
                      ? "bg-[#1a3025] text-[#fdfbf9]"
                      : "bg-white text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025]"
                  }`}
                >
                  {c.emoji} {c.label}
                </button>
              ))}
          </div>

          <p className="mt-5 fl-display block text-sm font-bold leading-none text-[#1a3025]">
            Where is it?
          </p>
          {picked ? (
            <div className="mt-2 flex h-12 items-center gap-2.5 rounded-[13px] bg-white px-3.5 shadow-[inset_0_0_0_1.5px_#1a3025]">
              <MapPin size={15} className="shrink-0 text-[#1a3025]" />
              <span className="fl-display min-w-0 flex-1 truncate pt-[2px] text-base font-bold text-[#1a3025]">
                {picked.name}
              </span>
              <button
                type="button"
                aria-label="Change place"
                onClick={() => {
                  setPicked(null);
                  setPlaceQuery("");
                }}
                className="shrink-0 text-[#1a3025]"
              >
                <X size={13} />
              </button>
            </div>
          ) : (
            <>
              <div className="mt-2 flex h-12 items-center gap-2.5 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white px-3.5 focus-within:border-[#1a3025]">
                <Search size={18} className="shrink-0 text-[#1a3025]/60" />
                {/* text-base: sub-16px inputs make iOS Safari auto-zoom. */}
                <input
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  placeholder="Sofitel Hotel, a car park, anywhere"
                  className="h-full min-w-0 flex-1 bg-transparent text-base focus:outline-none placeholder:text-[#1a3025]/60"
                />
                {resolving && (
                  <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-[#1a3025]/20 border-t-[#1a3025]" />
                )}
              </div>
              {placeResults.length > 0 && (
                <div className="mt-1.5 overflow-hidden rounded-[13px] bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
                  {placeResults.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      disabled={resolving}
                      onClick={() => pickResult(r)}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left active:bg-[#1a3025]/[0.06] disabled:opacity-60"
                    >
                      {r.kind === "google" ? (
                        <Search size={13} className="shrink-0 text-[#1a3025]/60" />
                      ) : (
                        <MapPin size={13} className="shrink-0 text-[#1a3025]/60" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm text-[#1a3025]">
                        {r.name}
                      </span>
                      <span className="max-w-[40%] shrink-0 truncate text-xs text-[#1a3025]/60">
                        {r.sub}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-1 text-xs text-[#1a3025]/60">
                Search finds anywhere, so the spot pins to the map.
              </p>
            </>
          )}

          <p className="mt-5 fl-display block text-sm font-bold leading-none text-[#1a3025]">
            How to get there
          </p>
          <textarea
            value={directions}
            onChange={(e) => setDirections(e.target.value)}
            placeholder="Go into the building and up to level 1"
            rows={2}
            maxLength={300}
            className="mt-2 w-full resize-none px-3.5 py-2.5 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025]"
          />

          <p className="mt-4 fl-display block text-sm font-bold leading-none text-[#1a3025]">Details</p>
          <input
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={DETAIL_HINTS[category] || DETAIL_HINTS.other}
            maxLength={200}
            className="mt-2 h-12 w-full px-3.5 rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025]"
          />

          <div className="mt-4 flex items-center gap-2">
            {previews.map((src, i) => (
              <div key={src} className="relative">
                <img
                  src={src}
                  alt=""
                  className="h-16 w-16 object-cover bg-[#1a3025]/[0.06]"
                />
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => {
                    setFiles((prev) => prev.filter((_, j) => j !== i));
                    setPreviews((prev) => prev.filter((_, j) => j !== i));
                  }}
                  className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1a3025] text-white"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
            {files.length < 4 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-16 w-16 items-center justify-center rounded-[13px] border-[1.5px] border-dashed border-[#1a3025]/40 bg-white text-[#1a3025]"
              >
                <Camera size={18} strokeWidth={1.6} />
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
        <div
          className="shrink-0 border-t-[1.5px] border-[#1a3025]/[0.12] px-5 pt-3"
          style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            disabled={!canSave || saving}
            onClick={save}
            className="fl-gothic lowercase w-full h-[52px] rounded-[13px] bg-[#90f972] text-2xl leading-none text-[#1a3025] active:scale-[0.99] transition disabled:bg-[#1a3025]/[0.12] disabled:text-[#1a3025]/60"
          >
            {saving ? "Saving…" : "Add spot"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
