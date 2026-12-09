import { useEffect, useRef } from "react";
import L from "leaflet";
import { LocateFixed } from "lucide-react";
import styles from "./MissionMap.module.css";

export type MapPin = { id: string; lat: number; lng: number; label: string; number: number; tone: "open" | "draft" };
export type MapBlip = { id: string; name: string; lat: number; lng: number; isMe: boolean };

type Props = {
  pins: MapPin[];
  blips: MapBlip[];
  // When set, tapping the map calls it (used to drop a pin while making a mission).
  onTap?: (point: { lat: number; lng: number }) => void;
  hint?: string;
  // Move the map here when it changes (e.g. after picking an address).
  focus?: { lat: number; lng: number } | null;
};

const DEFAULT_CENTER: L.LatLngTuple = [45.5017, -73.5673]; // Montreal
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function MissionMap({ pins, blips, onTap, hint, focus }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinLayer = useRef(L.layerGroup());
  const blipLayer = useRef(L.layerGroup());
  const fitted = useRef(false);
  const tapRef = useRef(onTap);
  tapRef.current = onTap;

  // Create the map once.
  useEffect(() => {
    if (!boxRef.current) return;
    const map = L.map(boxRef.current, { zoomControl: false }).setView(DEFAULT_CENTER, 12);
    // Standard OpenStreetMap tiles, recoloured to a night look in CSS.
    // shortcut: OSM's public tile server is fair-use only; fine for a couple, switch provider if the app grows.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    pinLayer.current.addTo(map);
    blipLayer.current.addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => tapRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(boxRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Mission pins.
  useEffect(() => {
    const layer = pinLayer.current;
    layer.clearLayers();
    pins.forEach((p) => {
      const icon = L.divIcon({
        className: "",
        html: `<div class="${styles.pin} ${styles[p.tone]}"><span>${p.number}</span></div>`,
        iconSize: [30, 40],
        iconAnchor: [15, 40],
      });
      L.marker([p.lat, p.lng], { icon }).bindTooltip(esc(p.label), { direction: "top", offset: [0, -38] }).addTo(layer);
    });
    const map = mapRef.current;
    if (map && !fitted.current && pins.length > 0) {
      fitted.current = true;
      map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 15 });
    }
  }, [pins]);

  // Live crew blips.
  useEffect(() => {
    const layer = blipLayer.current;
    layer.clearLayers();
    blips.forEach((b) => {
      const icon = L.divIcon({
        className: "",
        html: `<div class="${styles.blip} ${b.isMe ? styles.me : ""}"><i></i><b>${esc(b.isMe ? "You" : b.name)}</b></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([b.lat, b.lng], { icon, zIndexOffset: 1000 }).addTo(layer);
    });
  }, [blips]);

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.setView([focus.lat, focus.lng], Math.max(mapRef.current.getZoom(), 15));
  }, [focus]);

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => mapRef.current?.setView([coords.latitude, coords.longitude], 15),
      () => undefined,
    );

  return (
    <div className={`${styles.wrap} ${onTap ? styles.picking : ""}`}>
      <div ref={boxRef} className={styles.map} />
      {hint && <div className={styles.hint}>{hint}</div>}
      <button type="button" className={styles.locate} onClick={locate} aria-label="Center map on me">
        <LocateFixed size={20} />
      </button>
    </div>
  );
}
