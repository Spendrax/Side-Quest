import { Car, DollarSign, Gift, Heart, Home, Plane, Shirt, Utensils, Wrench, type LucideIcon } from "lucide-react";
import type { ObjectiveType } from "./types";

// The 9 mission types (travel = a trip or destination, shown in blue), in the order the picker shows them.
export const objectiveTypes: { id: ObjectiveType; label: string; Icon: LucideIcon }[] = [
  { id: "money", label: "Money", Icon: DollarSign },
  { id: "chore", label: "Chore", Icon: Wrench },
  { id: "drive", label: "Ride", Icon: Car },
  { id: "outfit", label: "Outfit", Icon: Shirt },
  { id: "food", label: "Food & drink", Icon: Utensils },
  { id: "love", label: "Love", Icon: Heart },
  { id: "gift", label: "Gift", Icon: Gift },
  { id: "home", label: "Home", Icon: Home },
  { id: "travel", label: "Travel", Icon: Plane },
];
