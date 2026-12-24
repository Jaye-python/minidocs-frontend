import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { api, getToken, getStoredEmail, setStoredEmail, setToken } from "./api";

interface AuthState {
  token: string | null;
  email: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(getToken());
  const [email, setEmail] = useState<string | null>(getStoredEmail());

  useEffect(() => {
    if (token && !email) {
      api
        .me()
        .then((user) => {
          setStoredEmail(user.email);
          setEmail(user.email);
        })
        .catch(() => {
          /* unauthenticated renders will redirect via the router */
        });
    }
  }, [token, email]);

  const login = useCallback(async (loginEmail: string, password: string) => {
    await api.login(loginEmail, password);
    const user = await api.me();
    setStoredEmail(user.email);
    setTokenState(getToken());
    setEmail(user.email);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setTokenState(null);
    setEmail(null);
  }, []);

  return (
    <AuthContext.Provider value={{ token, email, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
