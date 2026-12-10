import { Clock, Heart, MapPin as PlaceIcon, Navigation, Plane } from "lucide-react";
import { objectiveTypes } from "../lib/objectiveTypes";
import { directionsUrl } from "../lib/navigate";
import { countdown } from "../lib/countdown";
import { useNow } from "../hooks/useNow";
import { Avatar } from "./Avatar";
import type { ObjectiveType } from "../lib/types";
import type { MapPin } from "./MissionMap";
import styles from "./QuestCard.module.css";

type PinProps = { type: ObjectiveType; draft?: boolean; active: boolean; distance: string | null };

// The map pin: navy drop with the mission type icon, a pink heart and a white ring, distance underneath.
// Travel pins are blue with a plane, so a trip never looks like an errand.
export function MapPinIcon({ type, draft, active, distance }: PinProps) {
  const Icon = objectiveTypes.find((t) => t.id === type)?.Icon;
  const travel = type === "travel";
  return (
    <div className={`${styles.pin} ${active ? styles.active : ""} ${draft ? styles.draft : ""} ${travel ? styles.travel : ""}`}>
      <svg viewBox="0 0 64 64" className={styles.ring} aria-hidden="true">
        <circle cx="32" cy="32" r="28" />
      </svg>
      <svg viewBox="0 0 40 50" className={styles.drop} aria-hidden="true">
        <path d="M20 49C20 49 2 30 2 19a18 18 0 0 1 36 0c0 11-18 30-18 30z" />
      </svg>
      {Icon && <Icon className={styles.icon} size={18} strokeWidth={2.4} />}
      {!travel && <Heart className={styles.heart} size={16} fill="currentColor" strokeWidth={0} />}
      {distance && <span className={styles.distance}>{distance}</span>}
    </div>
  );
}

// The mission card that pops up beside a pin, GTA style. Tap the card to close it.
export function QuestCard({ pin, onClose }: { pin: MapPin; onClose: () => void }) {
  const now = useNow();
  const travel = pin.type === "travel";
  const due = pin.dueAt ? countdown(pin.dueAt, now) : null;
  return (
    <div
      className={`${styles.card} ${travel ? styles.travelCard : ""}`}
      role="dialog"
      aria-label={pin.title}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      {travel ? <span className={`${styles.tag} ${styles.travelTag}`}>Travel</span> : pin.isNew && <span className={styles.tag}>New quest</span>}
      <div className={styles.head}>
        {travel ? (
          <span className={styles.initial}>
            <Plane size={18} />
          </span>
        ) : (
          <Avatar className={styles.initial} name={pin.fromName} url={pin.fromAvatar} />
        )}
        <h3 className={styles.title}>{pin.title}</h3>
      </div>
      <p className={styles.reward}>
        <span className={styles.hearts}>
          +
          {Array.from({ length: pin.reward }, (_, i) => (
            <Heart key={i} size={13} fill="currentColor" strokeWidth={0} />
          ))}
        </span>
        {travel ? `A trip ${pin.fromName} dreams of` : `${pin.fromName} will appreciate this`}
      </p>
      {pin.details && <p className={styles.details}>{pin.details}</p>}
      {due && (
        <p className={`${styles.due} ${due.late ? styles.late : ""}`}>
          <Clock size={14} /> {due.text}
        </p>
      )}
      {pin.acceptedBy && (
        <p className={styles.accepted}>
          {pin.acceptedBy === "You" ? "You're on the way" : `${pin.acceptedBy} is on the way`}{pin.acceptedDistance ? ` · ${pin.acceptedDistance} away` : ""}
        </p>
      )}
      {pin.place && (
        <p className={styles.place}>
          <PlaceIcon size={14} /> {pin.place}
        </p>
      )}
      {!pin.draft && (
        <a
          className={styles.navigate}
          href={directionsUrl(pin.lat, pin.lng)}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          <Navigation size={14} /> Navigate
        </a>
      )}
    </div>
  );
}
