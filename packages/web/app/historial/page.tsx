"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Row {
  paymentId: string;
  status: string;
}

export default function HistorialPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // En el sandbox interno se consulta el estado de pagos conocidos.
    // (Demo: muestra un ejemplo; en producción se persiste el historial.)
    setRows([
      { paymentId: "—", status: "—" },
    ]);
  }, []);

  return (
    <div>
      <h1>Historial de transferencias</h1>
      {error && <div className="error">{error}</div>}
      <div className="card">
        <p className="muted">
          El historial completo se persiste en producción. En esta iteración
          puedes consultar el estado de un pago vía la API del gateway.
        </p>
        <table>
          <thead>
            <tr>
              <th>Payment ID</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{r.paymentId}</td>
                <td>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
