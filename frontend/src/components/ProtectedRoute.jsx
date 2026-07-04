import { Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { isAuthenticated } from '../utils/auth';

export default function ProtectedRoute({ children, allowedRole }) {
  const { user, loadingUser } = useApp();

  // If we are actively checking the user's /me endpoint status, show a light loading shell
  if (loadingUser && isAuthenticated()) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8f9fa',
        color: '#212529',
        fontFamily: 'sans-serif'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '40px',
            height: '40px',
            border: '4px solid #dee2e6',
            borderTopColor: '#6c3ce9',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }}></div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p>Verifying session...</p>
        </div>
      </div>
    );
  }

  // If not authenticated, force redirect to Login
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  // If authenticated but the role is specified and does not match, redirect to corresponding dashboard
  if (allowedRole && user && user.role !== allowedRole) {
    if (user.role === 'customer') {
      return <Navigate to="/dashboard/customer" replace />;
    } else if (user.role === 'builder') {
      return <Navigate to="/dashboard/builder" replace />;
    } else {
      return <Navigate to="/" replace />;
    }
  }

  return children;
}
