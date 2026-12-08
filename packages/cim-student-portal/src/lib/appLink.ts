import { useQuery } from '@tanstack/react-query';
import { API } from 'cim-cloud';

const appLink = () =>
  fetch(`${API}/health`)
    .then((r) => r.json())
    .then((h: { appUrl?: string | null }) => h.appUrl ?? null);

/** Where the Android app is downloaded from. An admin sets it under Settings; null until then. */
export const useAppLink = () => useQuery({ queryKey: ['app-link'], queryFn: appLink });
