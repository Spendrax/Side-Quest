import { useState } from "react";
import { ArrowLeft, Heart, Plus, X } from "lucide-react";
import type { Crew, Redemption, Reward } from "../lib/types";
import styles from "./RewardsShop.module.css";

type Props = {
  crew: Crew;
  meId: string;
  rewards: Reward[];
  redemptions: Redemption[];
  balance: (userId: string) => number;
  onAdd: (name: string, cost: number) => void;
  onRemove: (rewardId: number) => void;
  onRedeem: (reward: Reward) => void;
  onBack: () => void;
};

const ago = (iso: string) => {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000);
  return h < 1 ? "just now" : h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

// Spend the hearts earned on missions on real-life rewards the crew sets up.
export function RewardsShop({ crew, meId, rewards, redemptions, balance, onAdd, onRemove, onRedeem, onBack }: Props) {
  const [name, setName] = useState("");
  const [cost, setCost] = useState("10");
  const mine = balance(meId);
  const names = Object.fromEntries(crew.members.map((m) => [m.id, m.display_name]));

  return (
    <section>
      <button type="button" className={styles.back} onClick={onBack}>
        <ArrowLeft size={18} /> Missions
      </button>
      <p className="eyebrow">Spend your respect</p>
      <h1 className="title">Rewards</h1>

      <div className={styles.scores}>
        {crew.members.map((m) => (
          <div key={m.id} className={`${styles.score} ${m.id === meId ? styles.me : ""}`}>
            <span>{m.id === meId ? "You" : m.display_name}</span>
            <b>
              {balance(m.id)} <Heart size={16} fill="currentColor" strokeWidth={0} />
            </b>
          </div>
        ))}
      </div>

      {rewards.length === 0 && <p className={styles.empty}>No rewards yet. Add the first one below, like "Movie night pick" for 10 hearts.</p>}
      <ul className={styles.list}>
        {rewards.map((r) => (
          <li key={r.id} className={styles.reward}>
            <span className={styles.rewardName}>{r.name}</span>
            <button className="btn btn-sm" disabled={mine < r.cost} onClick={() => onRedeem(r)}>
              {r.cost} <Heart size={14} fill="currentColor" strokeWidth={0} />
            </button>
            <button className={styles.remove} aria-label={`Remove ${r.name}`} onClick={() => onRemove(r.id)}>
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>

      <form
        className={styles.add}
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(cost);
          if (!name.trim() || !(n >= 1 && n <= 999)) return;
          onAdd(name.trim(), Math.round(n));
          setName("");
        }}
      >
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New reward" maxLength={60} aria-label="Reward name" />
        <input className={`input ${styles.cost}`} type="number" min={1} max={999} value={cost} onChange={(e) => setCost(e.target.value)} aria-label="Cost in hearts" />
        <button className="btn btn-outline" aria-label="Add reward">
          <Plus size={18} />
        </button>
      </form>

      {redemptions.length > 0 && (
        <>
          <h2 className={styles.section}>Recently redeemed</h2>
          <ul className={styles.history}>
            {redemptions.map((d) => (
              <li key={d.id}>
                <b>{d.user_id === meId ? "You" : names[d.user_id] ?? "Crew"}</b> got "{d.reward_name}" for {d.cost} ♥ · {ago(d.created_at)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
