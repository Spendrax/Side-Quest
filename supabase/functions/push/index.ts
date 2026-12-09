// Side Quest push sender (Supabase Edge Function "push").
// Actions (POST JSON, signed-in user's token in Authorization):
//   { action: "publicKey" }                      -> { publicKey } for subscribing a phone
//   { action: "notify", title, body, tag }       -> pushes to everyone else in the caller's crew
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const APP_URL = "https://spendrax.github.io/Side-Quest/";

// The VAPID key pair lives in the private push_keys table; made once, on first use.
async function vapidKeys() {
  const existing = await admin.from("push_keys").select("public_key, private_key").eq("id", 1).maybeSingle();
  if (existing.data) return existing.data;
  const k = webpush.generateVAPIDKeys();
  // ignoreDuplicates: if two calls race, the first pair wins and both read it back.
  await admin.from("push_keys").upsert(
    { id: 1, public_key: k.publicKey, private_key: k.privateKey },
    { onConflict: "id", ignoreDuplicates: true },
  );
  const saved = await admin.from("push_keys").select("public_key, private_key").eq("id", 1).single();
  if (saved.error) throw saved.error;
  return saved.data;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth.user) return json({ error: "Sign in first" }, 401);
    const me = auth.user.id;

    const input = await req.json().catch(() => ({}));
    const keys = await vapidKeys();
    if (input.action === "publicKey") return json({ publicKey: keys.public_key });
    if (input.action !== "notify") return json({ error: "Unknown action" }, 400);

    const title = text(input.title, 100);
    const body = text(input.body, 200);
    if (!title) return json({ error: "Missing title" }, 400);

    const profile = await admin.from("profiles").select("crew_id").eq("id", me).single();
    if (!profile.data?.crew_id) return json({ sent: 0 });
    const mates = await admin.from("profiles").select("id").eq("crew_id", profile.data.crew_id).neq("id", me);
    const ids = (mates.data ?? []).map((m) => m.id);
    if (ids.length === 0) return json({ sent: 0 });
    const subs = await admin.from("push_subscriptions").select("endpoint, subscription").in("user_id", ids);

    webpush.setVapidDetails(APP_URL, keys.public_key, keys.private_key);
    const payload = JSON.stringify({ title, body, tag: text(input.tag, 60) || undefined, url: APP_URL });
    const results = await Promise.allSettled(
      (subs.data ?? []).map((s) => webpush.sendNotification(s.subscription, payload, { TTL: 3600, urgency: "high" })),
    );

    // Phones that uninstalled or turned alerts off answer 404/410: forget them.
    const gone = results.reduce<string[]>((acc, r, i) => {
      const code = r.status === "rejected" ? (r.reason as { statusCode?: number }).statusCode : undefined;
      return code === 404 || code === 410 ? [...acc, subs.data![i].endpoint] : acc;
    }, []);
    if (gone.length > 0) await admin.from("push_subscriptions").delete().in("endpoint", gone);

    const sent = results.reduce((n, r) => (r.status === "fulfilled" ? n + 1 : n), 0);
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
