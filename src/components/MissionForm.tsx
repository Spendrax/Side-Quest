import { useState } from "react";
import { ArrowLeft, MapPin, Plus, Send, X } from "lucide-react";
import { AddressSearch } from "./AddressSearch";
import { Hearts } from "./Hearts";
import { objectiveTypes } from "../lib/objectiveTypes";
import type { MissionDraft } from "../hooks/useMissionDraft";
import styles from "./MissionForm.module.css";

type Props = {
  draft: MissionDraft;
  near: { lat: number; lng: number } | null;
  onFocusPlace: (p: { lat: number; lng: number }) => void;
  onBack: () => void;
  onSubmit: () => void;
  submitting: boolean;
};

export function MissionForm({ draft, near, onFocusPlace, onBack, onSubmit, submitting }: Props) {
  const [showErrors, setShowErrors] = useState(false);
  const missing = (v: string) => showErrors && !v.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!draft.name.trim() || draft.objectives.some((o) => !o.title.trim())) return;
    onSubmit();
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <button type="button" className={styles.back} onClick={onBack}>
        <ArrowLeft size={18} /> Missions
      </button>
      <p className="eyebrow">Quest drop</p>
      <h1 className="title">New mission</h1>

      <div className={styles.row}>
        <label className={styles.field} style={{ flex: 1.4 }}>
          <span className="label">Mission name</span>
          <input
            className="input"
            value={draft.name}
            onChange={(e) => draft.setName(e.target.value)}
            placeholder="Saturday date night"
            maxLength={80}
            aria-invalid={missing(draft.name)}
          />
        </label>
        <label className={styles.field}>
          <span className="label">For</span>
          <input className="input" value={draft.forName} onChange={(e) => draft.setForName(e.target.value)} placeholder="His name" maxLength={60} />
        </label>
      </div>

      <label className={styles.field}>
        <span className="label">
          Before <small>optional deadline</small>
        </span>
        <input className="input" type="datetime-local" value={draft.dueAt} onChange={(e) => draft.setDueAt(e.target.value)} />
      </label>

      {draft.objectives.map((o, i) => {
        const isActive = i === draft.active;
        return (
          <fieldset
            key={o.key}
            className={`${styles.objective} ${isActive ? styles.active : ""}`}
            onFocusCapture={() => draft.setActive(i)}
            onClick={() => draft.setActive(i)}
          >
            {draft.objectives.length > 1 && (
              <legend className={styles.objHead}>
                <span>Objective {i + 1}</span>
                <button type="button" className={styles.remove} onClick={() => draft.remove(i)} aria-label={`Remove objective ${i + 1}`}>
                  <X size={16} />
                </button>
              </legend>
            )}
            <label className={styles.field}>
              <span className="label">Quest / objective</span>
              <input
                className="input"
                value={o.title}
                onChange={(e) => draft.update(i, { title: e.target.value })}
                placeholder="Get me a bubble tea"
                maxLength={120}
                aria-invalid={missing(o.title)}
              />
            </label>
            <label className={styles.field}>
              <span className="label">
                Details <small>optional</small>
              </span>
              <textarea
                className="input"
                value={o.details}
                onChange={(e) => draft.update(i, { details: e.target.value })}
                placeholder="Brown sugar, less ice."
                maxLength={500}
                rows={2}
              />
            </label>

            <div className={styles.field}>
              <span className="label">Type</span>
              <div className={styles.types}>
                {objectiveTypes.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`${styles.chip} ${o.type === id ? styles.on : ""}`}
                    aria-pressed={o.type === id}
                    aria-label={label}
                    title={label}
                    onClick={() => draft.update(i, { type: id })}
                  >
                    <Icon size={18} />
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.field}>
              <span className="label">Reward</span>
              <div className={styles.rewards}>
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`${styles.chip} ${styles.reward} ${o.reward === n ? styles.on : ""}`}
                    aria-pressed={o.reward === n}
                    onClick={() => draft.update(i, { reward: n })}
                  >
                    <Hearts n={n} />
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.field}>
              <span className="label">Location</span>
              <AddressSearch
                value={o.place_label}
                near={near}
                onChange={(label) => draft.update(i, { place_label: label })}
                onPick={(p) => {
                  draft.update(i, { place_label: p.label, lat: p.lat, lng: p.lng });
                  onFocusPlace(p);
                }}
              />
              {o.lat !== null && o.lng !== null ? (
                <p className={styles.pinNote}>
                  <MapPin size={14} /> Pin dropped. Tap the map to move it.
                  <button type="button" className={styles.clearPin} onClick={() => draft.update(i, { lat: null, lng: null })}>
                    Remove pin
                  </button>
                </p>
              ) : (
                isActive && <p className={styles.hint}>Or tap the map above to drop a pin.</p>
              )}
            </div>
          </fieldset>
        );
      })}

      {draft.objectives.length < 10 && (
        <button type="button" className="btn btn-outline btn-wide" onClick={draft.add}>
          <Plus size={18} /> Add objective
        </button>
      )}
      {showErrors && <p className="error">Fill in the mission name and every objective.</p>}

      <div className={styles.bar}>
        <button className={`btn btn-soft ${styles.send}`} disabled={submitting}>
          <Send size={18} /> {submitting ? "Sending…" : "Send mission"}
        </button>
      </div>
    </form>
  );
}
