import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import './Navbar.css';

export default function Navbar() {
  const { backendStatus, user, logout } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  // Determine dashboard link dynamically
  const dashboardPath = user
    ? user.role === 'customer'
      ? '/dashboard/customer'
      : '/dashboard/builder'
    : '/login';

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/builders', label: 'Find Builders' },
    { to: dashboardPath, label: 'Dashboard' },
  ];

  const handleAuthAction = () => {
    if (user) {
      logout();
      navigate('/');
    } else {
      navigate('/login');
    }
  };

  return (
    <nav className="navbar" id="main-navbar">
      <div className="navbar-inner container">
        {/* Logo */}
        <Link to="/" className="navbar-logo" id="navbar-logo">
          <div className="logo-icon">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect x="2" y="14" width="10" height="12" rx="2" fill="url(#g1)" />
              <rect x="14" y="8" width="12" height="18" rx="2" fill="url(#g2)" />
              <rect x="6" y="2" width="16" height="8" rx="2" fill="url(#g3)" opacity="0.8" />
              <defs>
                <linearGradient id="g1" x1="2" y1="14" x2="12" y2="26" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#8B5CF6" /><stop offset="1" stopColor="#6C3CE9" />
                </linearGradient>
                <linearGradient id="g2" x1="14" y1="8" x2="26" y2="26" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#A78BFA" /><stop offset="1" stopColor="#6C3CE9" />
                </linearGradient>
                <linearGradient id="g3" x1="6" y1="2" x2="22" y2="10" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#F59E0B" /><stop offset="1" stopColor="#FBBF24" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span className="logo-text">
            Build<span className="logo-accent">Connect</span>
          </span>
        </Link>

        {/* Nav Links */}
        <div className="navbar-links">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`nav-link ${location.pathname === link.to ? 'active' : ''}`}
              id={`nav-link-${link.label.toLowerCase().replace(/\s/g, '-')}`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="navbar-right">
          <div className={`status-indicator ${backendStatus}`} id="api-status-indicator">
            <span className="status-dot"></span>
            <span className="status-label">
              {backendStatus === 'connected' && 'API Online'}
              {backendStatus === 'checking' && 'Checking…'}
              {backendStatus === 'unreachable' && 'API Offline'}
              {backendStatus === 'db_issue' && 'DB Issue'}
            </span>
          </div>
          <button className="btn btn-primary btn-sm" id="btn-get-started" onClick={handleAuthAction}>
            {user ? 'Log Out' : 'Log In'}
          </button>
        </div>
      </div>
    </nav>
  );
}
