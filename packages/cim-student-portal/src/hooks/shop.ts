import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth';
import {
  getBundle,
  getSeries,
  getSeriesAccess,
  listMyAttempts,
  listMyOrders,
  listMySeriesAccess,
  listPublishedBundles,
  listPublishedSeries,
  listSeriesTests,
} from '@/lib/shop';

export const usePublishedSeries = () =>
  useQuery({ queryKey: ['series', 'published'], queryFn: listPublishedSeries });

export const useSeries = (id?: string) =>
  useQuery({ queryKey: ['series', id], queryFn: () => getSeries(id!), enabled: !!id });

export const useSeriesTests = (id?: string) =>
  useQuery({ queryKey: ['series-tests', id], queryFn: () => listSeriesTests(id!), enabled: !!id });

export function useSeriesAccess(seriesId?: string) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['series-access', user?.id, seriesId],
    queryFn: () => getSeriesAccess(user!.id, seriesId!),
    enabled: !!user && !!seriesId,
  });
}

export function useMySeriesAccess() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['series-access-all', user?.id],
    queryFn: () => listMySeriesAccess(user!.id),
    enabled: !!user,
  });
}

export const usePublishedBundles = () =>
  useQuery({ queryKey: ['bundles', 'published'], queryFn: listPublishedBundles });

export const useBundle = (id?: string) =>
  useQuery({ queryKey: ['bundle', id], queryFn: () => getBundle(id!), enabled: !!id });

export function useMyOrders() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['orders', user?.id],
    queryFn: () => listMyOrders(user!.id),
    enabled: !!user,
  });
}

export function useMyAttempts() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: ['attempts', user?.id],
    queryFn: () => listMyAttempts(user!.id),
    enabled: !!user,
  });
}
