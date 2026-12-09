import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Blip } from "../lib/types";

const STALE_MS = 30 * 60 * 1000; // a blip not updated for 30 min is hidden

// Everyone in the crew who is sharing their location, kept live.
export function useCrewBlips(crewId: number) {
  const [blips, setBlips] = useState<Record<string, Blip>>({});

  useEffect(() => {
    const load = async () => {
      const since = new Date(Date.now() - STALE_MS).toISOString();
      const { data } = await supabase
        .from("user_locations")
        .select("user_id, lat, lng, updated_at")
        .eq("crew_id", crewId)
        .gt("updated_at", since);
      setBlips(Object.fromEntries((data ?? []).map((b) => [b.user_id, b])));
    };
    void load();
    const channel = supabase
      .channel(`blips-${crewId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_locations", filter: `crew_id=eq.${crewId}` }, (p) => {
        const row = p.new as Blip;
        if (!row?.user_id) return; // deletes are handled below
        setBlips((prev) => ({ ...prev, [row.user_id]: row }));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "user_locations" }, (p) => {
        const gone = (p.old as { user_id?: string }).user_id;
        if (gone) setBlips(({ [gone]: _removed, ...rest }) => rest);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void load();
      });
    return () => void supabase.removeChannel(channel);
  }, [crewId]);

  return Object.values(blips);
}
