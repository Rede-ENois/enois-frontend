import type { LucideIcon } from "lucide-react";

export type GameStat = {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  tone?: "default" | "danger" | "success" | "accent";
};
