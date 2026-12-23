/** Ficha administrativa de uma comunidade (GET /admin/moderation/communities/{id}). */
export type AdminCommunityOverview = {
  id: string;
  name: string;
  ownerId: string;
  members: number;
  admins: number;
  /** Último login do dono (ISO); null quando a conta nunca abriu sessão. */
  ownerLastLoginAt?: string | null;
  /** Dono sem login há mais de 7 dias: a administração da plataforma pode passar o controle. */
  ownerInactive?: boolean;
};
