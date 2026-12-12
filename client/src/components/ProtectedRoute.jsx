import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-page justify-content-center align-items-center p-4">
        <div className="card p-4 text-center shadow-sm border-0">
          <div className="spinner-border text-primary mx-auto mb-2" role="status" />
          <div className="small text-secondary fw-medium">Loading your LostLink workspace...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
