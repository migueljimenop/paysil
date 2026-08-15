"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type StoredPayment } from "@/lib/api";

export default function HistorialPage() {
  const router = useRouter();
  const [rows, setRows] = useState<StoredPayment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .history()
      .then((data) => {
        setRows(data);
        setLoading(false);
      })
      .catch((e) => {
        setError((e as Error).message);
        setLoading(false);
        // Sesión inválida -> login.
        if (String((e as Error).message).includes("401")) router.replace("/login");
      });
  }, [router]);

  if (loading) return <p className="muted">Cargando historial...</p>;

  return (
    <div>
      <h1>Historial de transferencias</h1>
      {error && <div className="error">{error}</div>}
      {rows.length === 0 && (
        <p className="muted">Todavía no hay transferencias.</p>
      )}
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Payment ID</th>
              <th>IPC</th>
              <th>Tipo</th>
              <th>Monto</th>
              <th>Estado</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.paymentId}</td>
                <td>{r.ipcId}</td>
                <td>
                  {r.paymentType === "PAYMENT_RECURRENT" ? "Recurrente" : "Único"}
                </td>
                <td>
                  {r.amount} {r.currency}
                </td>
                <td>{r.status}</td>
                <td>{new Date(r.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
