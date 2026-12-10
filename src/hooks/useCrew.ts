import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Crew, Profile } from "../lib/types";

// My profile and, once I'm in one, my crew with its members.
export function useCrew(userId: string) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [crew, setCrew] = useState<Crew | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const me = await supabase.from("profiles").select("id, display_name, crew_id, avatar_url").eq("id", userId).single();
    if (me.error) {
      setError(me.error.message);
      setLoading(false);
      return;
    }
    setProfile(me.data);
    if (me.data.crew_id === null) {
      setCrew(null);
    } else {
      const [c, members] = await Promise.all([
        supabase.from("crews").select("id, invite_code").eq("id", me.data.crew_id).single(),
        supabase.from("profiles").select("id, display_name, avatar_url").eq("crew_id", me.data.crew_id).order("display_name"),
      ]);
      if (c.error || members.error) setError((c.error ?? members.error)!.message);
      else setCrew({ ...c.data, members: members.data });
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Someone joins the crew, or changes their name or picture: reload so it shows right away.
  const crewId = profile?.crew_id ?? null;
  useEffect(() => {
    if (crewId === null) return;
    const channel = supabase
      .channel(`crew-${crewId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `crew_id=eq.${crewId}` }, () => void reload())
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [crewId, reload]);

  return { profile, crew, loading, error, reload };
}
