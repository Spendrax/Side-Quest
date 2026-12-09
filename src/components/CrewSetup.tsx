import { useState } from "react";
import { supabase } from "../lib/supabase";
import styles from "./CrewSetup.module.css";

// First run: start a crew (get a code to send) or join one with the partner's code.
export function CrewSetup({ onJoined }: { onJoined: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (call: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError(null);
    const { error } = await call();
    setBusy(false);
    if (error) setError(error.message);
    else onJoined();
  };

  return (
    <section className={styles.wrap}>
      <p className="eyebrow">Before the first mission</p>
      <h1 className="title">Form your crew</h1>
      <p className={styles.text}>One of you starts a crew and sends the 6-letter code. The other one types it in here.</p>

      <button className="btn btn-wide" disabled={busy} onClick={() => run(() => supabase.rpc("create_crew"))}>
        Start a new crew
      </button>

      <div className={styles.or}>or join one</div>
      <form
        className={styles.joinRow}
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => supabase.rpc("join_crew", { code }));
        }}
      >
        <input
          className={`input ${styles.code}`}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
          placeholder="CODE"
          aria-label="Crew code"
          autoCapitalize="characters"
        />
        <button className="btn btn-outline" disabled={code.length !== 6 || busy}>
          Join
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
