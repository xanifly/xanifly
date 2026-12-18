import { Auth, type AuthUser } from "@/auth/session";

export function useAuthUser(): AuthUser | null {
  return Auth.data();
}

export function useAuth() {
  const user = Auth.data();
  return {
    user,
    isAuthenticated: Boolean(user),
    isAdmin: user?.type === "admin",
  };
}
