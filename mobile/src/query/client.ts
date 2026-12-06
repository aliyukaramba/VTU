import { QueryClient } from "@tanstack/react-query";
import { toApiError } from "@/api/errors";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      // Never retry an auth failure, and never blindly retry money-adjacent reads more than twice.
      retry: (failureCount, error) => {
        const e = toApiError(error);
        if (e.status === 401 || e.status === 403 || e.status === 404 || e.status === 422) return false;
        return failureCount < 2;
      },
      refetchOnReconnect: true,
    },
    mutations: {
      // Purchases are NEVER retried automatically: a retry could charge twice.
      retry: false,
    },
  },
});
