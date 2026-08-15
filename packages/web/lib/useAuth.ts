"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";

interface AuthUser {
  username: string;
  sub: string;
}

/**
 * Hook de autenticación para páginas protegidas de la app web.
 * Verifica la sesión (cookie httpOnly del gateway); si no hay sesión,
 * redirige a /login.
 */
export function useAuth() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((u) => {
        if (active) {
          setUser(u);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
          router.replace("/login");
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  return { user, loading };
}
