import { useEffect } from "react";
import { Heart } from "lucide-react";
import { playMissionPassed } from "../lib/sound";
import styles from "./MissionPassed.module.css";

// Full-screen "MISSION PASSED" banner, like the game. Tap or wait 4 s to close.
export function MissionPassed({ name, hearts, onDone }: { name: string; hearts: number; onDone: () => void }) {
  useEffect(() => {
    playMissionPassed();
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className={styles.overlay} onClick={onDone} role="alert">
      <div className={styles.band}>
        <p className={styles.passed}>Mission passed!</p>
        <p className={styles.name}>{name}</p>
        <p className={styles.respect}>
          Respect +{hearts} <Heart size={18} fill="currentColor" strokeWidth={0} />
        </p>
      </div>
    </div>
  );
}
