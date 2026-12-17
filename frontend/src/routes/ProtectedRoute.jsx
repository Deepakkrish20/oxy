import { Navigate, Outlet } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { useAppStore } from '@/store/useAppStore';

/**
 * Route protection placeholder.
 * Member 4 & Member 2: Replace `isAuthenticated` check with verified JWT session + RBAC guard.
 */
export function ProtectedRoute({ requiredRole = null }) {
  const { isAuthenticated, currentUser } = useAppStore();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  if (requiredRole && currentUser?.role && currentUser.role !== requiredRole) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  return <Outlet />;
}
