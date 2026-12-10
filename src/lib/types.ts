export type ObjectiveType = "money" | "chore" | "drive" | "outfit" | "food" | "love" | "gift" | "home" | "travel";

export type Profile = { id: string; display_name: string; crew_id: number | null; avatar_url: string | null };
export type Crew = { id: number; invite_code: string; members: { id: string; display_name: string; avatar_url: string | null }[] };

export type Objective = {
  id: number;
  mission_id: number;
  position: number;
  title: string;
  details: string | null;
  type: ObjectiveType;
  reward: number;
  place_label: string | null;
  lat: number | null;
  lng: number | null;
  done: boolean;
  done_by: string | null;
};

export type Mission = {
  id: number;
  name: string;
  for_name: string | null;
  status: "open" | "done";
  created_at: string;
  completed_at: string | null;
  created_by: string;
  due_at: string | null;
  accepted_by: string | null;
  accepted_at: string | null;
  objectives: Objective[];
};

export type Reward = { id: number; name: string; cost: number; created_by: string | null };
export type Redemption = { id: number; reward_name: string; cost: number; user_id: string; created_at: string };
export type Score = { user_id: string; earned: number; spent: number };

export type Blip = { user_id: string; lat: number; lng: number; updated_at: string };
export type Place = { label: string; lat: number; lng: number };
