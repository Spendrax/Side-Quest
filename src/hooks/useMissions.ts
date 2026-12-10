import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Mission } from "../lib/types";

const WEEK_MS = 7 * 24 * 3600 * 1000;

// Open missions + ones passed this week, kept live: any change by either phone reloads the list.
export function useMissions(crewId: number) {
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const weekAgo = new Date(Date.now() - WEEK_MS).toISOString();
    const { data, error } = await supabase
      .from("missions")
      .select("id, name, for_name, status, created_at, completed_at, created_by, due_at, accepted_by, accepted_at, objectives(*)")
      .eq("crew_id", crewId)
      .or(`status.eq.open,completed_at.gt.${weekAgo}`)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return setError(error.message);
    setError(null);
    setMissions(
      (data as Mission[]).map((m) => ({ ...m, objectives: [...m.objectives].sort((a, b) => a.position - b.position) })),
    );
  }, [crewId]);

  useEffect(() => {
    void load();
    // A save touches several rows at once: wait a beat and reload once.
    let timer: ReturnType<typeof setTimeout>;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 250);
    };
    const channel = supabase
      .channel(`missions-${crewId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "missions", filter: `crew_id=eq.${crewId}` }, soon)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "missions" }, soon)
      .on("postgres_changes", { event: "*", schema: "public", table: "objectives", filter: `crew_id=eq.${crewId}` }, soon)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") soon(); // catch up after a reconnect
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [crewId, load]);

  return { missions, error, reload: load };
}
