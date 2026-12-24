/** Ficha administrativa de um grupo (GET /admin/moderation/groups/{id}). */
export type AdminGroupOverview = {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  status: string;
  members: number;
  admins: number;
  /** Último login do dono (ISO); null quando a conta nunca abriu sessão. */
  ownerLastLoginAt?: string | null;
  /** Dono sem login há mais de 7 dias: a administração da plataforma pode passar o controle. */
  ownerInactive?: boolean;
};
