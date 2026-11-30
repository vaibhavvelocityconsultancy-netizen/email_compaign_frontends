import { startTransition, useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRecoilState } from "recoil";
import {
  clearAuthTokens,
  getCurrentUser,
  hasAuthTokens,
  loginUser,
  logoutUser,
  registerUser,
} from "./api";
import { AuthContext, authStateAtom } from "./auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [{ user, status }, setAuthState] = useRecoilState(authStateAtom);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!hasAuthTokens()) {
      queryClient.clear();
      startTransition(() => {
        setAuthState({ user: null, status: "anonymous" });
      });
      return;
    }
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        setAuthState({ user: currentUser, status: "authenticated" });
      })
      .catch(() => {
        if (!active) return;
        clearAuthTokens();
        queryClient.clear();
        setAuthState({ user: null, status: "anonymous" });
      });

    return () => {
      active = false;
    };
  }, [queryClient, setAuthState]);

  async function login(email: string, password: string) {
    queryClient.clear();
    const currentUser = await loginUser(email, password);
    setAuthState({ user: currentUser, status: "authenticated" });
  }

  async function register(data: {
    first_name: string;
    last_name: string;
    email: string;
    password: string;
  }) {
    queryClient.clear();
    const currentUser = await registerUser(data);
    setAuthState({ user: currentUser, status: "authenticated" });
  }

  async function logout() {
    queryClient.clear();
    try {
      await logoutUser();
    } catch {
      clearAuthTokens();
    } finally {
      setAuthState({ user: null, status: "anonymous" });
    }
  }

  return (
    <AuthContext.Provider value={{ user, status, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
