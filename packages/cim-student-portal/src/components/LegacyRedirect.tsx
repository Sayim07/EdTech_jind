import { Navigate, useLocation } from 'react-router';

/** Old addresses (/library, /history ...) now live under /student. Keeps bookmarks working. */
export default function LegacyRedirect() {
  const { pathname, search, hash, state } = useLocation();
  return <Navigate to={`/student${pathname}${search}${hash}`} state={state} replace />;
}
