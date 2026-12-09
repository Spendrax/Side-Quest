import { useEffect, useState } from "react";

// Chrome/Android fires this once when the app can be installed; catch it at load
// (it can fire before React mounts) and keep it for the Install button.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  saved = e as InstallEvent;
  listeners.forEach((l) => l());
});

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

// "android": a real install prompt is ready. "ios": show the Share > Add to Home Screen steps.
// null: already installed, or this browser can't install.
export function useInstallPrompt() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  const kind = isInstalled() ? null : saved ? "android" : isIos() ? "ios" : null;
  const install = async () => {
    if (!saved) return;
    await saved.prompt();
    await saved.userChoice;
    saved = null;
    rerender((n) => n + 1);
  };
  return { kind, install };
}
