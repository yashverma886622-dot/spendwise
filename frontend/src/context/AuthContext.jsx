import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  apiClient,
  getStoredAuth,
  setStoredAuth,
  clearStoredAuth,
  setAuthFailureHandler,
} from '../api/client.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getStoredAuth().user);
  const [loading, setLoading] = useState(true);

  const handleForcedLogout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
  }, []);

  useEffect(() => {
    setAuthFailureHandler(handleForcedLogout);
    const { accessToken, refreshToken } = getStoredAuth();
    if (!accessToken && !refreshToken) {
      setLoading(false);
      return;
    }

    apiClient
      .get('/auth/me')
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setStoredAuth({ user: data.user });
        }
      })
      .catch(() => {
        clearStoredAuth();
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [handleForcedLogout]);

  const login = async (email, password) => {
    const data = await apiClient.post(
      '/auth/login',
      { email, password },
      { skipAuth: true }
    );
    setStoredAuth({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    return data.user;
  };

  const register = async ({ name, email, password, role }) => {
    const data = await apiClient.post(
      '/auth/register',
      { name, email, password, role },
      { skipAuth: true }
    );
    setStoredAuth({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    return data.user;
  };

  const updateProfile = async (name) => {
    const data = await apiClient.put('/auth/profile', { name });
    if (data?.user) {
      setUser(data.user);
      setStoredAuth({ user: data.user });
    }
    return data.user;
  };

  const logout = async () => {
    const { refreshToken } = getStoredAuth();
    try {
      await apiClient.post('/auth/logout', { refreshToken }, { skipAuth: true });
    } catch {
      // Ignore network errors on logout
    } finally {
      clearStoredAuth();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
