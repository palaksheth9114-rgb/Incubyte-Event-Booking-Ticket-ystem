import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useState,
} from 'react';
import { AUTH_STORAGE_KEY } from '../api/client';
import { User } from '../types/api';

interface StoredAuthState {
  user: User;
  token: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  setAuth: (user: User, token: string) => void;
  updateUser: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const loadInitialAuthState = (): StoredAuthState | null => {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthState>;
    if (parsed.user && typeof parsed.token === 'string' && parsed.token) {
      return { user: parsed.user, token: parsed.token };
    }
    return null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [authState, setAuthState] = useState<StoredAuthState | null>(
    loadInitialAuthState
  );

  const setAuth = useCallback((user: User, token: string) => {
    const nextState: StoredAuthState = { user, token };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
    setAuthState(nextState);
  }, []);

  const updateUser = useCallback((user: User) => {
    setAuthState((prev) => {
      if (!prev) return null;
      const nextState: StoredAuthState = { user, token: prev.token };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
      return nextState;
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuthState(null);
  }, []);

  const value: AuthContextValue = {
    user: authState?.user ?? null,
    token: authState?.token ?? null,
    isAuthenticated: Boolean(authState?.token),
    isAdmin: authState?.user.role === 'admin',
    setAuth,
    updateUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
