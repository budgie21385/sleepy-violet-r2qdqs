// One spot pin for every map: the member map and a shared Spots link.
import L from "leaflet";
import { spotCategory } from "../components/SpotSheet";

// Spot pins (Sep 6 — the friend knowledge layer): category emoji in a white
// circle with the olive ring. Deliberately unlike venue emoji pins — a spot
// is a tip, not a place to browse.
export function createSpotIcon(category, hit = 38) {
  const c = spotCategory(category);
  return L.divIcon({
    // `hit` is the tap area around the 34px circle.
    html: `<div style="width:${hit}px;height:${hit}px;display:flex;align-items:center;justify-content:center"><div style="box-sizing:border-box;width:34px;height:34px;border-radius:50%;background:#fff;border:2.5px solid #1a3025;box-shadow:0 1px 3px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-size:16px;">${c.emoji}</div></div>`,
    className: "friend-checkin-icon",
    iconSize: [hit, hit],
    iconAnchor: [hit / 2, hit / 2],
  });
}
