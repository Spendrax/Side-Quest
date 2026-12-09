import { useState } from "react";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import styles from "./Login.module.css";

// Shown after opening the password-reset link from the email.
export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setError(error.message);
    toast("Password saved");
    onDone();
  };

  return (
    <main className={styles.page}>
      <p className={styles.brand}>Side Quest</p>
      <h1 className="title">New password</h1>
      <form onSubmit={save} className={styles.form}>
        <label>
          <span className="label">Password</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
        </label>
        <button className="btn btn-wide">Save password</button>
      </form>
      {error && <p className="error">{error}</p>}
    </main>
  );
}
