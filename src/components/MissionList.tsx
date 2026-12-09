import { useState } from "react";
import { Check, MapPin, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Hearts } from "./Hearts";
import { objectiveTypes } from "../lib/objectiveTypes";
import type { Mission } from "../lib/types";
import styles from "./MissionList.module.css";

type Props = {
  missions: Mission[] | null;
  names: Record<string, string>;
  meId: string;
  onNew: () => void;
  onToggle: (objectiveId: number, done: boolean, missionName: string) => void;
  onSetStatus: (missionId: number, done: boolean, missionName: string) => void;
  onDelete: (missionId: number) => void;
  onFocusPlace: (p: { lat: number; lng: number }) => void;
};

const timeAgo = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

export function MissionList({ missions, names, meId, onNew, onToggle, onSetStatus, onDelete, onFocusPlace }: Props) {
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const open = missions?.filter((m) => m.status === "open") ?? [];
  const done = missions?.filter((m) => m.status === "done") ?? [];

  const card = (m: Mission) => {
    const passed = m.status === "done";
    return (
      <article key={m.id} className={`${styles.card} ${passed ? styles.passed : ""}`}>
        <header className={styles.cardHead}>
          <div>
            <h2 className={styles.cardTitle}>{m.name}</h2>
            <p className={styles.meta}>
              From {m.created_by === meId ? "you" : names[m.created_by] ?? "your crew"}
              {m.for_name ? ` · for ${m.for_name}` : ""} · {timeAgo(m.created_at)}
            </p>
          </div>
          {passed && <span className={styles.stamp}>Passed</span>}
        </header>

        <ol className={styles.objectives}>
          {m.objectives.map((o, i) => {
            const Icon = objectiveTypes.find((t) => t.id === o.type)?.Icon;
            return (
              <li key={o.id} className={`${styles.objective} ${o.done ? styles.done : ""}`}>
                <button
                  type="button"
                  className={styles.check}
                  aria-pressed={o.done}
                  aria-label={o.done ? `Mark "${o.title}" not done` : `Mark "${o.title}" done`}
                  onClick={() => onToggle(o.id, !o.done, m.name)}
                >
                  {o.done ? <Check size={18} /> : <span>{i + 1}</span>}
                </button>
                <div className={styles.objBody}>
                  <div className={styles.objTitle}>
                    {Icon && <Icon size={16} className={styles.typeIcon} />}
                    <span className={styles.objText}>{o.title}</span>
                    <Hearts n={o.reward} />
                  </div>
                  {o.details && <p className={styles.details}>{o.details}</p>}
                  {o.place_label && (
                    <button
                      type="button"
                      className={styles.place}
                      disabled={o.lat === null || o.lng === null}
                      onClick={() => o.lat !== null && o.lng !== null && onFocusPlace({ lat: o.lat, lng: o.lng })}
                    >
                      <MapPin size={14} /> {o.place_label}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <footer className={styles.actions}>
          <button className={`btn btn-sm ${passed ? "btn-ghost" : "btn-soft"}`} onClick={() => onSetStatus(m.id, !passed, m.name)}>
            {passed ? <RotateCcw size={16} /> : <Check size={16} />} {passed ? "Reopen" : "Mission passed"}
          </button>
          {confirmDelete === m.id ? (
            <button className="btn btn-sm btn-danger" onClick={() => onDelete(m.id)}>
              Delete for both of you?
            </button>
          ) : (
            <button className="btn btn-sm btn-ghost" aria-label="Delete mission" onClick={() => setConfirmDelete(m.id)}>
              <Trash2 size={16} />
            </button>
          )}
        </footer>
      </article>
    );
  };

  return (
    <section>
      <p className="eyebrow">Quest log</p>
      <h1 className="title">Missions</h1>
      <button className="btn btn-outline btn-wide" onClick={onNew}>
        <Plus size={18} /> New mission
      </button>

      {missions === null && <div className={styles.skeleton} />}
      {missions && open.length === 0 && <p className={styles.empty}>No open missions. Quiet day in the city.</p>}
      {open.map(card)}
      {done.length > 0 && <h2 className={styles.section}>Passed this week</h2>}
      {done.map(card)}
    </section>
  );
}
