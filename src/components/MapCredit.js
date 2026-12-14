// MAP CREDIT (Mark, Dec 14, 2026: "has the leaflet logo down the bottom").
// Drops Leaflet's own badge (the "🇺🇦 Leaflet" prefix) from a map's credit
// line. The OpenStreetMap + CARTO credit stays: their terms require it. It's
// made small and faint in styles.css (.leaflet-control-attribution).
// Put <NoLeafletPrefix /> inside any <MapContainer>.
import { useEffect } from "react";
import { useMap } from "react-leaflet";

export function NoLeafletPrefix() {
  const map = useMap();
  useEffect(() => {
    map.attributionControl?.setPrefix(false);
  }, [map]);
  return null;
}
