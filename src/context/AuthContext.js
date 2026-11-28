// ============ context/AuthContext.js ============
import { createContext, useState, useContext, useEffect } from 'react';
import { authService } from '../services/authService';
import { tokenStore } from '../services/api';
import { useRouter } from 'next/router';

const AuthContext = createContext();

// Last known profile, so pages (admin especially) render instantly instead of waiting for the
// profile request on every load. The server still checks the token on every API call.
const USER_KEY = 'dc_user';
const readCachedUser = () => {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
};
const writeCachedUser = (u) => {
  try { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); } catch { /* private mode */ }
};

export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const setUser = (u) => {
    setUserState(u);
    writeCachedUser(u);
  };

  useEffect(() => {
    const hasSession = tokenStore.getAccess() || tokenStore.getRefresh();
    if (!hasSession) {
      // guest: nothing to check, don't make visitors wait for a request
      writeCachedUser(null);
      setLoading(false);
      return;
    }
    const cached = readCachedUser();
    if (cached) {
      setUserState(cached);
      setLoading(false);
    }
    checkAuth();   // refresh in the background
  }, []);

  const checkAuth = async () => {
    try {
      const response = await authService.getProfile();
      setUser(response.data);
    } catch (error) {
      // a slow or dropped connection shouldn't log the shop out; only a real "not logged in" does
      const status = error.response?.status;
      if (status === 401 || status === 403 || !readCachedUser()) setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (credentials) => {
    const response = await authService.login(credentials);
    setUser(response.data.user);
    return response;
  };

  const googleLogin = async (idToken) => {
    const response = await authService.googleLogin(idToken);
    setUser(response.data.user);
    return response;
  };

  const register = async (userData) => {
    const response = await authService.register(userData);
    setUser(response.data.user);
    return response;
  };

  const logout = async () => {
    try { await authService.logout(); } catch (_) {}
    tokenStore.clear();
    setUser(null);
    router.push('/');
  };

  const isAdmin = () => {
    return user?.role === 'ADMIN';
  };

  const isAuthenticated = () => {
    return user !== null;
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      googleLogin,
      register,
      logout,
      isAdmin,
      isAuthenticated,
      checkAuth
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};