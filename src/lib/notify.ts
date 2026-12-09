import { supabase } from "./supabase";

// Ask the "push" edge function to ping the rest of the crew. Never throws:
// a failed notification must not fail the mission itself.
export async function notifyCrew(title: string, body: string, tag: string) {
  const { error } = await supabase.functions.invoke("push", { body: { action: "notify", title, body, tag } });
  if (error) console.error("Notification failed", error);
}
