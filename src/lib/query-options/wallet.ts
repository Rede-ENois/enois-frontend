import { queryOptions } from "@tanstack/react-query";

import { walletApi } from "@/lib/api/wallet";

export const walletQueries = {
  wallet: () =>
    queryOptions({
      queryKey: ["carteira"] as const,
      queryFn: () => walletApi.wallet(),
    }),
};
