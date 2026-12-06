import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';

import {
  login as loginRequest,
  register as registerRequest,
  getCurrentUser,
  logoutSession,
} from '../api/auth';

import {
  getToken,
  setToken,
  removeToken,
} from '../api/token';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Increment whenever the authentication session changes.
  const sessionVersion = useRef(0);

  // Clear local authentication state.
  const logout = useCallback(() => {
    sessionVersion.current += 1;

    removeToken();

    setUser(null);
    setAuthError(null);
    setLoading(false);
  }, []);

  // Explicit user sign-out.
  const signOut = useCallback(async () => {
    const token = getToken();

    // Start the revocation request while the token
    // is still available to the API client.
    const revocation = token
      ? logoutSession()
      : Promise.resolve();

    // Immediately remove local authentication.
    logout();

    try {
      await revocation;

      return true;
    } catch (error) {
      // An already invalid token needs no further revocation.
      if (error.status === 401) {
        return true;
      }

      // Local logout succeeded, but server revocation
      // could not be confirmed.
      return false;
    }
  }, [logout]);

  // Save authentication information.
  const saveSession = useCallback(response => {
    if (!response?.token || !response?.userId) {
      throw new Error(
        'Invalid authentication response.'
      );
    }

    sessionVersion.current += 1;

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
    setLoading(false);

    return authenticatedUser;
  }, []);

  // Authenticate an existing user.
  const login = useCallback(
    async (email, password) => {
      const version = ++sessionVersion.current;

      setAuthError(null);

      try {
        const response = await loginRequest(
          email,
          password
        );

        if (version !== sessionVersion.current) {
          throw new Error(
            'Authentication request cancelled.'
          );
        }

        return saveSession(response);
      } catch (error) {
        if (version === sessionVersion.current) {
          setAuthError(error.message);
        }

        throw error;
      }
    },
    [saveSession]
  );

  // Register a new user.
  const register = useCallback(
    async details => {
      const version = ++sessionVersion.current;

      setAuthError(null);

      try {
        const response = await registerRequest(details);

        if (version !== sessionVersion.current) {
          throw new Error(
            'Authentication request cancelled.'
          );
        }

        return saveSession(response);
      } catch (error) {
        if (version === sessionVersion.current) {
          setAuthError(error.message);
        }

        throw error;
      }
    },
    [saveSession]
  );

  // Synchronize an updated authenticated profile.
  const updateSessionProfile = useCallback(profile => {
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
        ...profile,
      };
    });
  }, []);

  // Refresh the current authenticated user's profile.
  const refreshUser = useCallback(async () => {
    const version = sessionVersion.current;
    const token = getToken();

    if (!token) {
      return null;
    }

    try {
      const profile = await getCurrentUser();

      if (
        version !== sessionVersion.current ||
        token !== getToken()
      ) {
        return null;
      }

      setUser(profile);
      setAuthError(null);

      return profile;
    } catch (error) {
      if (
        version === sessionVersion.current &&
        token === getToken() &&
        error.status === 401
      ) {
        logout();
      }

      throw error;
    }
  }, [logout]);

  // Restore authentication when the application loads.
  useEffect(() => {
    const controller = new AbortController();

    let active = true;

    const version = sessionVersion.current;
    const token = getToken();

    function isCurrentSession() {
      return (
        active &&
        version === sessionVersion.current &&
        token === getToken()
      );
    }

    async function restoreSession() {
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

        if (isCurrentSession()) {
          setUser(profile);
          setAuthError(null);
        }
      } catch (error) {
        if (isCurrentSession()) {
          if (error.status === 401) {
            logout();
          } else {
            setAuthError(error.message);
          }
        }
      } finally {
        if (isCurrentSession()) {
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
    if (!user) {
      return;
    }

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

      const remainingTime =
        payload.exp * 1000 - Date.now();

      if (remainingTime <= 0) {
        logout();
        return;
      }

      timeout = setTimeout(() => {
        if (token === getToken()) {
          logout();
        }
      }, remainingTime);
    } catch {
      logout();
    }

    return () => {
      clearTimeout(timeout);
    };
  }, [user, logout]);

  const value = {
    user,
    loading,
    authError,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    signOut,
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