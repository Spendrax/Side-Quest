import { useState } from "react";
import { Download, Share } from "lucide-react";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import styles from "./InstallButton.module.css";

// "Download the app" before signing in. Android: real install prompt. iPhone: the 2 Safari steps.
export function InstallButton() {
  const { kind, install } = useInstallPrompt();
  const [showSteps, setShowSteps] = useState(false);
  if (!kind) return null;

  return (
    <div className={styles.wrap}>
      <button type="button" className="btn btn-outline btn-wide" onClick={() => (kind === "android" ? void install() : setShowSteps((s) => !s))}>
        <Download size={18} /> Download the app
      </button>
      {kind === "ios" && showSteps && (
        <ol className={styles.steps}>
          <li>
            Tap <Share size={16} aria-label="Share" /> <b>Share</b> at the bottom of Safari.
          </li>
          <li>
            Choose <b>Add to Home Screen</b>, then <b>Add</b>.
          </li>
          <li>Open Side Quest from the new icon on your home screen.</li>
        </ol>
      )}
    </div>
  );
}
