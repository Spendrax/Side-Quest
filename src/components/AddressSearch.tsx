import { useEffect, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { geocode } from "../lib/geocode";
import type { Place } from "../lib/types";
import styles from "./AddressSearch.module.css";

type Props = {
  value: string;
  onChange: (label: string) => void;
  onPick: (place: Place) => void;
  near?: { lat: number; lng: number } | null;
};

// Type an address or a store name; pick a result to drop the pin there.
export function AddressSearch({ value, onChange, onPick, near }: Props) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Place[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const q = value.trim();

  // Search 400 ms after typing stops; ignore answers to older text.
  useEffect(() => {
    if (!open || q.length < 3) return setResults(null);
    let stale = false;
    const t = setTimeout(() => {
      setStatus("Searching…");
      geocode(q, near)
        .then((r) => !stale && (setResults(r), setStatus(r.length ? null : "No match. Try another name, or tap the map.")))
        .catch((e: Error) => !stale && setStatus(e.message));
    }, 400);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q, open, near]);

  return (
    <div className={styles.wrap}>
      <Search size={16} className={styles.icon} />
      <input
        className={`input ${styles.input}`}
        value={value}
        placeholder="Search a place or address, or tap the map"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && q.length >= 3 && (status || results?.length) ? (
        <div className={styles.results} role="listbox">
          {status && <div className={styles.note}>{status}</div>}
          {results?.map((p) => (
            <button
              key={`${p.lat},${p.lng}`}
              type="button"
              role="option"
              aria-selected="false"
              className={styles.result}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(p);
                setOpen(false);
              }}
            >
              <MapPin size={16} />
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
