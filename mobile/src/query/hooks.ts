import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountApi } from "@/api/account.api";
import { transactionsApi, type TransactionQuery } from "@/api/transactions.api";
import { servicesApi } from "@/api/services.api";
import { notificationsApi } from "@/api/notifications.api";
import { promotionsApi } from "@/api/promotions.api";
import { socialApi } from "@/api/social.api";
import { walletApi } from "@/api/wallet.api";
import { queryKeys } from "./keys";
import { referralsApi } from "@/api/referrals.api";
import { renewalsApi } from "@/api/renewals.api";
import { spendingApi } from "@/api/spending.api";
import { beneficiariesApi } from "@/api/beneficiaries.api";
import type { CableProvider, Network, TransactionStatus, TransactionType } from "@/types/api";
import { useAuthStore } from "@/store/auth.store";

const signedIn = () => useAuthStore.getState().status === "signedIn";

export function useBeneficiaries() {
  return useQuery({ queryKey: queryKeys.beneficiaries, queryFn: beneficiariesApi.list, enabled: signedIn() });
}

export function useAddBeneficiary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: beneficiariesApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.beneficiaries }),
  });
}

export function useRemoveBeneficiary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: beneficiariesApi.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.beneficiaries }),
  });
}

export function useSpending() {
  return useQuery({ queryKey: queryKeys.spending, queryFn: spendingApi.summary, enabled: signedIn() });
}

export function useRenewals() {
  return useQuery({ queryKey: queryKeys.renewals, queryFn: renewalsApi.list, enabled: signedIn() });
}

export function useReferrals() {
  return useQuery({ queryKey: queryKeys.referrals, queryFn: referralsApi.me, enabled: signedIn() });
}

export function useMe() {
  return useQuery({ queryKey: queryKeys.me, queryFn: accountApi.me, enabled: signedIn() });
}

export function useTransactions(filters: { type?: TransactionType; status?: TransactionStatus; q?: string; limit?: number }) {
  return useInfiniteQuery({
    queryKey: queryKeys.transactions({ type: filters.type, status: filters.status, q: filters.q }),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const query: TransactionQuery = { ...filters, cursor: pageParam };
      return transactionsApi.list(query);
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled: signedIn(),
  });
}

export function useTransaction(id: string) {
  return useQuery({ queryKey: queryKeys.transaction(id), queryFn: () => transactionsApi.get(id), enabled: !!id });
}

export function useDataPlans(network: Network | null) {
  return useQuery({
    queryKey: queryKeys.dataPlans(network ?? ""),
    queryFn: () => servicesApi.dataPlans(network as Network),
    enabled: !!network,
  });
}

export function useCablePackages(provider: CableProvider | null) {
  return useQuery({
    queryKey: queryKeys.cablePackages(provider ?? ""),
    queryFn: () => servicesApi.cablePackages(provider as CableProvider),
    enabled: !!provider,
  });
}

export function useNotifications() {
  return useQuery({ queryKey: queryKeys.notifications, queryFn: notificationsApi.list, enabled: signedIn() });
}

/** Promo cards for the home slider. Cached for 5 minutes, so the slider doesn't refetch on every visit. */
export function usePromotions() {
  return useQuery({ queryKey: queryKeys.promotions, queryFn: promotionsApi.list, enabled: signedIn(), staleTime: 5 * 60_000 });
}

/** Follow-us links set by admins. They change rarely, so they are cached for an hour. */
export function useSocialLinks() {
  return useQuery({ queryKey: queryKeys.socialLinks, queryFn: socialApi.links, enabled: signedIn(), staleTime: 60 * 60_000 });
}

export function useUnreadCount() {
  return useQuery({ queryKey: queryKeys.unreadCount, queryFn: notificationsApi.unreadCount, enabled: signedIn(), refetchInterval: 60_000 });
}

/** After any money movement: refresh the balance, history and notification count. */
export function useInvalidateAfterMoney() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.me }),
      qc.invalidateQueries({ queryKey: queryKeys.transactionsAll }),
      qc.invalidateQueries({ queryKey: queryKeys.referrals }),
      qc.invalidateQueries({ queryKey: queryKeys.unreadCount }),
    ]);
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.notifications });
      qc.invalidateQueries({ queryKey: queryKeys.unreadCount });
    },
  });
}

export function useFundWallet() {
  return useMutation({ mutationFn: (amountNaira: number) => walletApi.fund(amountNaira) });
}

export function useOpenFunding() {
  return useQuery({ queryKey: ["wallet", "open-funding"], queryFn: () => walletApi.openFunding() });
}

export function useCancelFunding() {
  return useMutation({ mutationFn: (internalReference: string) => walletApi.cancelFunding(internalReference) });
}

export function useVerifyFunding() {
  return useMutation({ mutationFn: (reference: string) => walletApi.verifyFunding(reference) });
}
