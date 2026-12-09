import { useEffect, useState } from "react";
import { onToast, type Toast } from "../lib/toast";
import styles from "./Toaster.module.css";

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(
    () =>
      onToast((t) => {
        setToasts((list) => [...list, t]);
        setTimeout(() => setToasts((list) => list.filter((x) => x.id !== t.id)), 4000);
      }),
    [],
  );
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`${styles.toast} ${t.error ? styles.bad : ""}`}>
          <strong>{t.title}</strong>
          {t.description && <span>{t.description}</span>}
        </div>
      ))}
    </div>
  );
}
