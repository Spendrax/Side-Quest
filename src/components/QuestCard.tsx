import { Heart, MapPin as PlaceIcon } from "lucide-react";
import { objectiveTypes } from "../lib/objectiveTypes";
import type { ObjectiveType } from "../lib/types";
import type { MapPin } from "./MissionMap";
import styles from "./QuestCard.module.css";

// The map pin: navy drop with the mission type icon, a pink heart and a white ring, distance underneath.
export function MapPinIcon({ type, draft, active, distance }: { type: ObjectiveType; draft?: boolean; active: boolean; distance: string | null }) {
  const Icon = objectiveTypes.find((t) => t.id === type)?.Icon;
  return (
    <div className={`${styles.pin} ${active ? styles.active : ""} ${draft ? styles.draft : ""}`}>
      <svg viewBox="0 0 64 64" className={styles.ring} aria-hidden="true">
        <circle cx="32" cy="32" r="28" />
      </svg>
      <svg viewBox="0 0 40 50" className={styles.drop} aria-hidden="true">
        <path d="M20 49C20 49 2 30 2 19a18 18 0 0 1 36 0c0 11-18 30-18 30z" />
      </svg>
      {Icon && <Icon className={styles.icon} size={18} strokeWidth={2.4} />}
      <Heart className={styles.heart} size={16} fill="currentColor" strokeWidth={0} />
      {distance && <span className={styles.distance}>{distance}</span>}
    </div>
  );
}

// The mission card that pops up beside a pin, GTA style.
export function QuestCard({ pin, onClose }: { pin: MapPin; onClose: () => void }) {
  return (
    <div
      className={styles.card}
      role="dialog"
      aria-label={pin.title}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      {pin.isNew && <span className={styles.newTag}>New quest</span>}
      <div className={styles.head}>
        <span className={styles.initial}>{pin.fromName.slice(0, 1).toUpperCase()}</span>
        <h3 className={styles.title}>{pin.title}</h3>
      </div>
      <p className={styles.reward}>
        <span className={styles.hearts}>
          +
          {Array.from({ length: pin.reward }, (_, i) => (
            <Heart key={i} size={13} fill="currentColor" strokeWidth={0} />
          ))}
        </span>
        {pin.fromName} will appreciate this
      </p>
      {pin.details && <p className={styles.details}>{pin.details}</p>}
      {pin.place && (
        <p className={styles.place}>
          <PlaceIcon size={14} /> {pin.place}
        </p>
      )}
    </div>
  );
}
