import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const SW_URL = `${import.meta.env.BASE_URL}sw.js`;

function base64UrlToBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

// Mission alerts on this phone. iPhone: only works once the app is added to the home screen.
export function usePush(userId: string) {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker
      .getRegistration(SW_URL)
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setEnabled(!!sub))
      .catch(() => setEnabled(false));
  }, [supported]);

  const enable = useCallback(async () => {
    if (!supported) throw new Error("On iPhone, add Side Quest to your home screen first, then open it from there.");
    const reg = await navigator.serviceWorker.register(SW_URL);
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are blocked for this app");
    const { data, error } = await supabase.functions.invoke("push", { body: { action: "publicKey" } });
    if (error) throw error;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(data.publicKey) }));
    const json = sub.toJSON();
    const saved = await supabase
      .from("push_subscriptions")
      .upsert({ endpoint: json.endpoint!, user_id: userId, subscription: json });
    if (saved.error) throw saved.error;
    setEnabled(true);
  }, [supported, userId]);

  const disable = useCallback(async () => {
    const reg = await navigator.serviceWorker.getRegistration(SW_URL);
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setEnabled(false);
  }, []);

  return { enabled, enable, disable };
}
