import { useState } from "react";
import type { ObjectiveType } from "../lib/types";

export type DraftObjective = {
  key: number;
  title: string;
  details: string;
  type: ObjectiveType;
  reward: number;
  place_label: string;
  lat: number | null;
  lng: number | null;
};

let nextKey = 1;
const blank = (): DraftObjective => ({
  key: nextKey++,
  title: "",
  details: "",
  type: "food",
  reward: 1,
  place_label: "",
  lat: null,
  lng: null,
});

// The mission being written. Lives in the main screen so the map and the form share it.
export function useMissionDraft() {
  const [name, setName] = useState("");
  const [forName, setForName] = useState("");
  const [dueAt, setDueAt] = useState(""); // datetime-local value, local time; "" = no deadline
  const [objectives, setObjectives] = useState<DraftObjective[]>(() => [blank()]);
  const [active, setActive] = useState(0);

  const update = (i: number, patch: Partial<DraftObjective>) =>
    setObjectives((list) => list.map((o, j) => (j === i ? { ...o, ...patch } : o)));

  return {
    name,
    setName,
    forName,
    setForName,
    dueAt,
    setDueAt,
    objectives,
    active,
    setActive,
    update,
    add: () => {
      setObjectives((list) => [...list, blank()]);
      setActive(objectives.length);
    },
    remove: (i: number) => {
      setObjectives((list) => list.filter((_, j) => j !== i));
      setActive((a) => Math.max(0, Math.min(a, objectives.length - 2)));
    },
    // A tap on the map drops the pin for the objective being edited.
    dropPin: (p: { lat: number; lng: number }) =>
      update(active, { lat: p.lat, lng: p.lng, place_label: objectives[active]?.place_label || "Pin on map" }),
    reset: () => {
      setName("");
      setForName("");
      setDueAt("");
      setObjectives([blank()]);
      setActive(0);
    },
    // Shape expected by the create_mission database function.
    toRpcArgs: () => ({
      p_name: name,
      p_for_name: forName,
      p_objectives: objectives.map(({ key: _key, ...o }) => o),
      p_due_at: dueAt ? new Date(dueAt).toISOString() : null,
    }),
  };
}

export type MissionDraft = ReturnType<typeof useMissionDraft>;
