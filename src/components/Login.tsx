import { useState } from "react";
import { supabase } from "../lib/supabase";
import { InstallButton } from "./InstallButton";
import styles from "./Login.module.css";

type Mode = "login" | "register" | "forgot";

export function Login() {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const redirectTo = window.location.origin + import.meta.env.BASE_URL;
    const { error } =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : mode === "register"
          ? await supabase.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: redirectTo } })
          : await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    if (error) return setMessage({ text: error.message, bad: true });
    if (mode === "forgot") setMessage({ text: "Check your email for the reset link." });
    // If email confirmation is on, sign-up waits for the link in the email.
    else if (mode === "register") {
      const { data } = await supabase.auth.getSession();
      if (!data.session) setMessage({ text: "Almost there: open the link we just emailed you." });
    }
  };

  return (
    <main className={styles.page}>
      <p className={styles.brand}>Side Quest</p>
      <InstallButton />
      <h1 className="title">{mode === "register" ? "New player" : mode === "forgot" ? "Reset password" : "Welcome back"}</h1>

      {mode !== "forgot" && (
        <div className={styles.tabs} role="tablist">
          {(["login", "register"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? styles.on : ""} onClick={() => setMode(m)}>
              {m === "login" ? "Log in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className={styles.form}>
        {mode === "register" && (
          <label>
            <span className="label">Your name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} autoComplete="nickname" />
          </label>
        )}
        <label>
          <span className="label">Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        {mode !== "forgot" && (
          <label>
            <span className="label">Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>
        )}
        <button className="btn btn-wide" disabled={busy}>
          {busy ? "…" : mode === "login" ? "Log in" : mode === "register" ? "Create account" : "Send reset link"}
        </button>
      </form>

      {message && <p className={message.bad ? "error" : styles.note}>{message.text}</p>}
      <button type="button" className={styles.link} onClick={() => setMode(mode === "forgot" ? "login" : "forgot")}>
        {mode === "forgot" ? "Back to log in" : "Forgot password?"}
      </button>
    </main>
  );
}
