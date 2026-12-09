export type ObjectiveType = "money" | "chore" | "drive" | "outfit" | "food" | "love" | "gift" | "home";

export type Profile = { id: string; display_name: string; crew_id: number | null };
export type Crew = { id: number; invite_code: string; members: { id: string; display_name: string }[] };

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
};

export type Mission = {
  id: number;
  name: string;
  for_name: string | null;
  status: "open" | "done";
  created_at: string;
  completed_at: string | null;
  created_by: string;
  objectives: Objective[];
};

export type Blip = { user_id: string; lat: number; lng: number; updated_at: string };
export type Place = { label: string; lat: number; lng: number };
