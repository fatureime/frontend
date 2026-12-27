import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { canUseModule } from './RequireServiceAccess';
import './ProtectedRoute.scss';

interface ProtectedRouteProps {
  children: ReactNode;
  /** Optional module permission required for this route (e.g. 'invoices', 'contracts') */
  module?: 'invoices' | 'contracts' | 'services';
}

const ProtectedRoute = ({ children, module }: ProtectedRouteProps) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="protected-route-loading">
        <div className="spinner"></div>
        <p>Duke u ngarkuar...</p>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Redirect if the user lacks the required module permission
  if (module && !canUseModule(user, module)) {
    return <Navigate to="/" replace />;
  }

  // Render protected content if authenticated
  return <>{children}</>;
};

export default ProtectedRoute;
