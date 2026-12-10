import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { LocateFixed } from "lucide-react";
import { MAP_STYLE_URL, applyGtaColors } from "../lib/gtaMapStyle";
import { distanceLabel } from "../lib/distance";
import type { ObjectiveType } from "../lib/types";
import { MapPinIcon, QuestCard } from "./QuestCard";
import styles from "./MissionMap.module.css";

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  type: ObjectiveType;
  reward: number;
  title: string;
  details: string | null;
  place: string | null;
  fromName: string;
  fromAvatar?: string | null;
  isNew: boolean;
  draft?: boolean;
  dueAt?: string | null;
  // "On my way": who accepted the mission and how far their blip is from this pin.
  acceptedBy?: string | null;
  acceptedDistance?: string | null;
};
export type MapBlip = { id: string; name: string; avatar?: string | null; lat: number; lng: number; isMe: boolean };
type Point = { lat: number; lng: number };

type Props = {
  pins: MapPin[];
  blips: MapBlip[];
  me: Point | null; // for the distance under each pin
  onTap?: (point: Point) => void; // set while making a mission: tap drops a pin
  hint?: string;
  focus?: Point | null; // move the map here when it changes
  spotlight?: string | null; // pin id to fly to and open (a new quest)
};

// The bundler doesn't copy MapLibre's worker on its own: ship it as a file and point MapLibre at it.
maplibregl.setWorkerUrl(workerUrl);

const DEFAULT_CENTER: [number, number] = [-73.5673, 45.5017]; // Montreal

type Slot = { marker: maplibregl.Marker; el: HTMLDivElement };

export function MissionMap({ pins, blips, me, onTap, hint, focus, spotlight }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pinSlots = useRef(new Map<string, Slot>());
  const blipSlots = useRef(new Map<string, Slot>());
  const card = useRef<Slot | null>(null);
  const fitted = useRef(false);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const tapRef = useRef(onTap);
  tapRef.current = onTap;

  // Create the map once.
  useEffect(() => {
    if (!boxRef.current) return;
    const map = new maplibregl.Map({
      container: boxRef.current,
      style: MAP_STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 12,
      attributionControl: { compact: true },
      pitchWithRotate: false,
      dragRotate: false,
    });
    map.on("load", () => {
      applyGtaColors(map);
      setReady(true);
    });
    map.on("click", (e) => {
      if (tapRef.current) tapRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      else setSelected(null);
    });
    const cardEl = document.createElement("div");
    card.current = { el: cardEl, marker: new maplibregl.Marker({ element: cardEl, anchor: "left", offset: [36, -26] }) };
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Keep one map marker per pin / blip; React draws into each marker's element.
  const sync = <T extends { id: string; lat: number; lng: number }>(slots: Map<string, Slot>, items: T[], onClick?: (id: string) => void) => {
    const map = mapRef.current;
    if (!map) return;
    const ids = new Set(items.map((i) => i.id));
    slots.forEach((slot, id) => {
      if (!ids.has(id)) {
        slot.marker.remove();
        slots.delete(id);
      }
    });
    items.forEach((item) => {
      let slot = slots.get(item.id);
      if (!slot) {
        const el = document.createElement("div");
        if (onClick)
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            onClick(item.id);
          });
        slot = { el, marker: new maplibregl.Marker({ element: el, anchor: onClick ? "bottom" : "center" }) };
        slot.marker.setLngLat([item.lng, item.lat]).addTo(map);
        slots.set(item.id, slot);
      } else slot.marker.setLngLat([item.lng, item.lat]);
    });
  };

  useEffect(() => {
    if (!ready) return;
    sync(pinSlots.current, pins, setSelected);
    sync(blipSlots.current, blips);
    redraw((n) => n + 1);
    if (!fitted.current && pins.length > 0) {
      fitted.current = true;
      const bounds = pins.reduce((b, p) => b.extend([p.lng, p.lat]), new maplibregl.LngLatBounds());
      mapRef.current!.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 0 });
    }
  }, [ready, pins, blips]);

  // Show the quest card next to the selected pin. Only re-place it when the pin really moves:
  // pins are rebuilt on every GPS update, and re-adding the card replayed its pop-in (the flashing).
  const selectedPin = pins.find((p) => p.id === selected) ?? null;
  const cardOnMap = useRef(false);
  useEffect(() => {
    const c = card.current;
    if (!c || !mapRef.current) return;
    if (!selectedPin) {
      c.marker.remove();
      cardOnMap.current = false;
      return;
    }
    c.marker.setLngLat([selectedPin.lng, selectedPin.lat]);
    if (!cardOnMap.current) {
      c.marker.addTo(mapRef.current);
      cardOnMap.current = true;
    }
  }, [selectedPin?.id, selectedPin?.lat, selectedPin?.lng, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.flyTo({ center: [focus.lng, focus.lat], zoom: Math.max(mapRef.current.getZoom(), 15) });
  }, [focus]);

  // A new quest arrived: fly there and pop its card, like the game.
  useEffect(() => {
    const p = pins.find((x) => x.id === spotlight);
    if (!ready || !p || !mapRef.current) return;
    setSelected(p.id);
    // Keep the pin left of centre so the card fits on the right.
    mapRef.current.flyTo({ center: [p.lng, p.lat], zoom: 15, offset: [-130, 30] });
  }, [spotlight, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => mapRef.current?.flyTo({ center: [coords.longitude, coords.latitude], zoom: 15 }),
      () => undefined,
    );

  return (
    <div className={`${styles.wrap} ${onTap ? styles.picking : ""}`}>
      <div ref={boxRef} className={styles.map} />
      {hint && <div className={styles.hint}>{hint}</div>}
      <button type="button" className={styles.locate} onClick={locate} aria-label="Center map on me">
        <LocateFixed size={20} />
      </button>

      {pins.map((p) => {
        const slot = pinSlots.current.get(p.id);
        return slot
          ? createPortal(
              <MapPinIcon type={p.type} draft={p.draft} active={p.id === selected} distance={me ? distanceLabel(me, p) : null} />,
              slot.el,
              p.id,
            )
          : null;
      })}
      {blips.map((b) => {
        const slot = blipSlots.current.get(b.id);
        return slot
          ? createPortal(
              <div className={`${styles.blip} ${b.isMe ? styles.me : ""}`}>
                <i>{b.avatar && <img src={b.avatar} alt="" />}</i>
                <b>{b.isMe ? "You" : b.name}</b>
              </div>,
              slot.el,
              b.id,
            )
          : null;
      })}
      {selectedPin && card.current && createPortal(<QuestCard pin={selectedPin} onClose={() => setSelected(null)} />, card.current.el)}
    </div>
  );
}
