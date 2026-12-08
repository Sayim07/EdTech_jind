import { Navigate, Outlet, useLocation } from 'react-router';
import { CimLoader } from 'cim-atoms';
import { auth } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';
import ConfirmEmail from './ConfirmEmail';

/** Wraps pages that need a logged-in student; sends everyone else to /login. */
export default function RequireAuth() {
  const { user, loading } = useAuthStore();
  const location = useLocation();

  if (loading) return <CimLoader fullPage />;

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  if (auth.currentUser?.mustVerify) return <ConfirmEmail email={user.email} />;

  return <Outlet />;
}
