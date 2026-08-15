"use client";

import { useEffect, useState } from "react";
import type { Consent } from "@paysil/shared";
import { api } from "@/lib/api";

export default function ConsentsPage() {
  const [consents, setConsents] = useState<Consent[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setConsents(await api.consents());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function revoke(id: string) {
    await api.revokeConsent(id);
    await load();
  }

  return (
    <div>
      <h1>Panel de consentimientos</h1>
      {error && <div className="error">{error}</div>}
      {consents.length === 0 && (
        <p className="muted">No hay consentimientos todavía.</p>
      )}
      {consents.map((c) => (
        <div className="card" key={c.id}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <strong>{c.id}</strong>
            <span className={`pill ${c.status}`}>{c.status}</span>
          </div>
          <p className="muted">
            IPC: {c.ipcId} · Creado: {new Date(c.createdAt).toLocaleString()}
          </p>
          <p>
            Propósito:{" "}
            <em>{c.authorizationDetails.purpose?.text}</em>
          </p>
          {c.status !== "REVOCADO" && c.status !== "EXPIRADO" && (
            <button onClick={() => revoke(c.id)}>Revocar</button>
          )}
        </div>
      ))}
    </div>
  );
}
