"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function SessionBar() {
  const router = useRouter();
  const [user, setUser] = useState<string | null>(null);

  useEffect(() => {
    api
      .me()
      .then((u) => setUser(u.username))
      .catch(() => setUser(null));
  }, []);

  async function logout() {
    await api.logout();
    setUser(null);
    router.replace("/login");
  }

  if (user) {
    return (
      <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span className="brand" style={{ fontSize: 13 }}>
          {user}
        </span>
        <button
          style={{ margin: 0, padding: "4px 10px", fontSize: 12 }}
          onClick={() => void logout()}
        >
          Salir
        </button>
      </span>
    );
  }
  return (
    <Link href="/login" className="navlink">
      Ingresar
    </Link>
  );
}
