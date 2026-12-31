import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import {
  Bomb,
  Brain,
  CircuitBoard,
  Fish,
  Flame,
  Gauge,
  Gavel,
  HelpCircle,
  type LucideIcon,
  Music2,
  Target,
  Wallet,
  Wand2,
} from "lucide-react";

export const ICONES_JOGOS: Record<ExperienciasGameId, LucideIcon> = {
  mistureba: Wand2,
  senha: Bomb,
  mosca: Target,
  torrar: Wallet,
  marcha: Gauge,
  ligado: Brain,
  deuruim: Flame,
  quente: HelpCircle,
  ritmo: Music2,
  pesca: Fish,
  circuito: CircuitBoard,
  leilao: Gavel,
};
