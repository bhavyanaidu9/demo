import { createContext, useContext, useState, useEffect } from 'react';
import { getToken, setToken, clearToken, isAuthenticated, apiRequest } from '../utils/auth';

const AppContext = createContext(null);

const API_BASE = 'http://localhost:8000';

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [backendStatus, setBackendStatus] = useState('checking');

  // Load user profile on startup if token exists
  const loadUserProfile = async () => {
    if (!isAuthenticated()) {
      setUser(null);
      setLoadingUser(false);
      return;
    }

    try {
      const response = await apiRequest('/auth/me');
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      } else {
        // Token was invalid/expired
        clearToken();
        setUser(null);
      }
    } catch (err) {
      console.error('Failed to load user profile:', err);
    } finally {
      setLoadingUser(false);
    }
  };

  // Check health and load profile on mount
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/health`);
        if (res.ok) {
          const data = await res.json();
          setBackendStatus(data.database === 'connected' ? 'connected' : 'db_issue');
        } else {
          setBackendStatus('unreachable');
        }
      } catch {
        setBackendStatus('unreachable');
      }
    };

    checkHealth();
    loadUserProfile();

    // Listen for custom authentication expired events
    const handleAuthExpired = () => {
      setUser(null);
    };
    window.addEventListener('auth_session_expired', handleAuthExpired);

    return () => {
      window.removeEventListener('auth_session_expired', handleAuthExpired);
    };
  }, []);

  const signupAction = async (email, password, name, role) => {
    const response = await fetch(`${API_BASE}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name, role }),
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.detail || 'Signup failed');
    }
    return response.json();
  };

  const loginAction = async (email, password) => {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.detail || 'Login failed');
    }

    const { access_token } = await response.json();
    setToken(access_token);
    
    // Load profile of logged-in user
    setLoadingUser(true);
    await loadUserProfile();
  };

  const logoutAction = () => {
    clearToken();
    setUser(null);
  };

  const value = {
    user,
    setUser,
    loadingUser,
    backendStatus,
    apiBase: API_BASE,
    login: loginAction,
    signup: signupAction,
    logout: logoutAction,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within <AppProvider>');
  return ctx;
}
