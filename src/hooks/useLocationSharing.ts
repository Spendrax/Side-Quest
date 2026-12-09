import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const STORAGE_KEY = "sidequest.sharing";
const MIN_INTERVAL_MS = 15_000; // send at most every 15 s...
const MIN_MOVE_M = 25; // ...and only after moving 25 m (or 2 min passed)
const MAX_SILENCE_MS = 120_000;

function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

// Shares this phone's GPS position with the crew while turned on.
// shortcut: browsers only report location while the app is open on screen; background tracking needs a native app.
export function useLocationSharing(userId: string, crewId: number) {
  const [sharing, setSharing] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const last = useRef<{ lat: number; lng: number; at: number } | null>(null);

  useEffect(() => {
    if (!sharing) return;
    if (!("geolocation" in navigator)) {
      setError("This phone can't share its location");
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setError(null);
        const pos = { lat: coords.latitude, lng: coords.longitude };
        setMe(pos);
        const now = Date.now();
        const prev = last.current;
        const due =
          !prev ||
          (now - prev.at > MIN_INTERVAL_MS && metersBetween(prev, pos) > MIN_MOVE_M) ||
          now - prev.at > MAX_SILENCE_MS;
        if (!due) return;
        last.current = { ...pos, at: now };
        void supabase
          .from("user_locations")
          .upsert({ user_id: userId, crew_id: crewId, ...pos, updated_at: new Date().toISOString() })
          .then(({ error }) => error && console.error("Location update failed", error));
      },
      (err) =>
        setError(err.code === err.PERMISSION_DENIED ? "Location permission is off for this app" : "Can't get your location"),
      { enableHighAccuracy: true, maximumAge: 10_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [sharing, userId, crewId]);

  const toggle = useCallback(() => {
    const next = !sharing;
    setSharing(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* private mode: just don't remember it */
    }
    if (!next) {
      last.current = null;
      setMe(null);
      void supabase.from("user_locations").delete().eq("user_id", userId);
    }
  }, [sharing, userId]);

  return { sharing, toggle, error, me };
}
