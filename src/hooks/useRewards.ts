import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Redemption, Reward, Score } from "../lib/types";

// The crew's rewards shop, what was redeemed lately, and everyone's hearts. Kept live.
export function useRewards(crewId: number) {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [scores, setScores] = useState<Score[]>([]);

  const loadScores = useCallback(async () => {
    const { data, error } = await supabase.rpc("crew_scores");
    if (!error) setScores((data as Score[]).map((s) => ({ ...s, earned: Number(s.earned), spent: Number(s.spent) })));
  }, []);

  const loadShop = useCallback(async () => {
    const [r, d] = await Promise.all([
      supabase.from("rewards").select("id, name, cost, created_by").eq("crew_id", crewId).order("cost"),
      supabase.from("redemptions").select("id, reward_name, cost, user_id, created_at").eq("crew_id", crewId).order("created_at", { ascending: false }).limit(10),
    ]);
    if (!r.error) setRewards(r.data);
    if (!d.error) setRedemptions(d.data);
  }, [crewId]);

  useEffect(() => {
    void loadShop();
    void loadScores();
    const reload = () => {
      void loadShop();
      void loadScores();
    };
    const channel = supabase
      .channel(`rewards-${crewId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rewards", filter: `crew_id=eq.${crewId}` }, reload)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "rewards" }, reload)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "redemptions", filter: `crew_id=eq.${crewId}` }, reload)
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [crewId, loadShop, loadScores]);

  const balance = (userId: string) => {
    const s = scores.find((x) => x.user_id === userId);
    return s ? s.earned - s.spent : 0;
  };

  return { rewards, redemptions, scores, balance, reloadScores: loadScores };
}
