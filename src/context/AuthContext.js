
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';

import {
  login as loginRequest,
  register as registerRequest,
  getCurrentUser,
} from '../api/auth';

import {
  getToken,
  setToken,
  removeToken,
} from '../api/token';

// Create the authentication context.
const AuthContext = createContext(null);

// Authentication provider.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Clear the authenticated session.
  const logout = useCallback(() => {
    removeToken();
    setUser(null);
    setAuthError(null);
  }, []);

  // Save authentication information returned by the API.
  const saveSession = useCallback((response) => {
    if (!response?.token || !response?.userId) {
      throw new Error('Invalid authentication response.');
    }

    setToken(response.token);

    const authenticatedUser = {
      userId: response.userId,
      firstName: response.firstName,
      lastName: response.lastName,
      username: response.username,
      email: response.email,
    };

    setUser(authenticatedUser);
    setAuthError(null);

    return authenticatedUser;
  }, []);

  // Authenticate an existing user.
  const login = useCallback(
    async (email, password) => {
      setAuthError(null);

      try {
        const response = await loginRequest(
          email,
          password
        );

        return saveSession(response);
      } catch (error) {
        setAuthError(error.message);
        throw error;
      }
    },
    [saveSession]
  );

  // Register and authenticate a new user.
  const register = useCallback(
    async (details) => {
      setAuthError(null);

      try {
        const response = await registerRequest(details);

        return saveSession(response);
      } catch (error) {
        setAuthError(error.message);
        throw error;
      }
    },
    [saveSession]
  );

  // Synchronize an updated authenticated profile.
const updateSessionProfile = useCallback((profile) => {
    setUser(previous => {
        if (
            !previous ||
            !getToken() ||
            previous.userId !== profile.userId
        ) {
            return previous;
        }

        return {
            ...previous,
            ...profile
        };
    });
}, []);

  // Refresh the authenticated user's profile.
  const refreshUser = useCallback(async () => {
    try {
      const profile = await getCurrentUser();

      setUser(profile);
      setAuthError(null);

      return profile;
    } catch (error) {
      if (error.status === 401) {
        logout();
      }

      throw error;
    }
  }, [logout]);

  // Restore authentication when the application loads.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function restoreSession() {
      const token = getToken();

      if (!token) {
        if (active) {
          setLoading(false);
        }
        return;
      }

      try {
        const profile = await getCurrentUser({
          signal: controller.signal,
        });

        if (active) {
          setUser(profile);
          setAuthError(null);
        }
      } catch (error) {
        if (active) {
          if (error.status === 401) {
            logout();
          } else {
            setAuthError(error.message);
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
      controller.abort();
    };
  }, [logout]);

  // Automatically clear expired authentication tokens.
  useEffect(() => {
    if (!user) return;

    const token = getToken();

    if (!token) {
      logout();
      return;
    }

    let timeout;

    try {
      const encodedPayload = token.split('.')[1];

      const base64 = encodedPayload
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const payload = JSON.parse(atob(base64));

      if (!Number.isFinite(payload.exp)) {
        logout();
        return;
      }

      const expirationTime = payload.exp * 1000;
      const remainingTime = expirationTime - Date.now();

      if (remainingTime <= 0) {
        logout();
        return;
      }

      timeout = setTimeout(logout, remainingTime);
    } catch {
      logout();
    }

    return () => {
      clearTimeout(timeout);
    };
  }, [user, logout]);

  // Values available to all authenticated components.
  const value = {
    user,
    loading,
    authError,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    refreshUser,
    updateSessionProfile,
    clearAuthError: () => setAuthError(null),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for accessing authentication state.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used within an AuthProvider.'
    );
  }

  return context;
}

export default AuthContext;
