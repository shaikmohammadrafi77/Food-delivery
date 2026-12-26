import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/orders";

export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  /** Null for a signed-in account that has not picked customer, restaurant or driver yet. */
  role: AppRole | null;
  /** True until the session and the account's role have been read. */
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ROLE_PRIORITY: readonly AppRole[] = ["admin", "restaurant", "driver", "customer"];

export function roleQueryKey(userId: string | null) {
  return ["role", userId] as const;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = lovable.auth.useSession();
  const sessionUser = session?.user ?? null;
  const userId = sessionUser?.id ?? null;

  const roleQuery = useQuery({
    queryKey: roleQueryKey(userId),
    enabled: userId !== null,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<AppRole | null> => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if (error) throw error;
      const roles = data.map((row) => row.role);
      return ROLE_PRIORITY.find((role) => roles.includes(role)) ?? null;
    },
  });

  const value = useMemo<AuthContextValue>(() => {
    const user: AuthUser | null = sessionUser
      ? {
          id: sessionUser.id,
          email: sessionUser.email ?? null,
          name: sessionUser.name ?? null,
          image: sessionUser.image ?? null,
        }
      : null;
    return {
      user,
      role: user ? (roleQuery.data ?? null) : null,
      loading: (user === null && isPending) || (user !== null && roleQuery.isPending),
    };
  }, [sessionUser, isPending, roleQuery.data, roleQuery.isPending]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
