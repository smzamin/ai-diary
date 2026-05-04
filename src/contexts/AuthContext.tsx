import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { authService, pocketbase } from '../services/pocketbase';

type AuthUser = Record<string, unknown> | null;

type AuthContextState = {
  user: AuthUser;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => void;
  loading: boolean;
};

const AuthContext = createContext<AuthContextState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser>(
    pocketbase.authStore.isValid ? pocketbase.authStore.model : null
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = pocketbase.authStore.onChange(() => {
      setUser(pocketbase.authStore.isValid ? pocketbase.authStore.model : null);
    });

    setLoading(false);
    return unsubscribe;
  }, []);

  async function signIn(email: string, password: string) {
    setLoading(true);
    const authData = await authService.signIn(email, password);
    setUser(authData.record);
    setLoading(false);
  }

  async function signUp(email: string, password: string, name: string) {
    setLoading(true);
    await authService.signUp(email, password, name);
    await signIn(email, password);
    setLoading(false);
  }

  function signOut() {
    authService.logout();
    setUser(null);
  }

  const value = useMemo(
    () => ({ user, signIn, signUp, signOut, loading }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
