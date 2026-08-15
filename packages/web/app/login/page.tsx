"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("demo");
  const [password, setPassword] = useState("demo123");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.login(username, password);
      router.replace("/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 380, margin: "40px auto" }}>
      <h1>Iniciar sesión</h1>
      <p className="muted">
        Acceso de demostración al sandbox interno de Portal SFA.
      </p>
      {error && <div className="error">{error}</div>}
      <div className="card">
        <label>Usuario</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)} />
        <label>Contraseña</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button disabled={busy} onClick={() => void submit()}>
          {busy ? "Entrando..." : "Ingresar"}
        </button>
        <p className="muted">
          Usuario demo: <code>demo</code> / <code>demo123</code>
        </p>
      </div>
    </div>
  );
}
