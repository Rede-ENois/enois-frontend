export interface ChatDockState {
  expanded: boolean;
  openChats: string[];
  /** Conversas abertas que estão recolhidas na barra compacta do dock. */
  minimizedChats: string[];

  toggleExpanded: () => void;
  collapse: () => void;
  expand: () => void;
  openChat: (id: string) => void;
  closeChat: (id: string) => void;
  minimizeChat: (id: string) => void;
  restoreChat: (id: string) => void;
}
