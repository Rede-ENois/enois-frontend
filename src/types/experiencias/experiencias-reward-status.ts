/** Estado visual do resgate da faísca diária (compatível com as views do design system). */
export type ExperienciasRewardStatus =
  | "idle"
  | "pending"
  | "error"
  | "login"
  | "granted"
  | "already_claimed"
  | "below_goal"
  | "ineligible";
