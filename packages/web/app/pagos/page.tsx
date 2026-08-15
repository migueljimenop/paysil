"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { PaymentInitiationResponse } from "@paysil/shared";
import { api, type AuthorizeResult } from "@/lib/api";

interface Draft {
  consentId: string;
  ipcId: string;
  amount: string;
  debtorAccount: string;
  creditorAccount: string;
}

function PagosContent() {
  const search = useSearchParams();
  const [ipcId, setIpcId] = useState("sim-a");
  const [amount, setAmount] = useState("15000.00");
  const [debtorAccount, setDebtorAccount] = useState("001-00012345-6");
  const [creditorAccount, setCreditorAccount] = useState("002-00098765-4");
  const [purpose, setPurpose] = useState(
    "Autorizo a Portal SFA a iniciar pagos desde mi cuenta."
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PaymentInitiationResponse | null>(null);

  const run = useCallback(async () => {
    const code = search.get("code");
    const consentId = search.get("consentId");
    if (code && consentId) {
      const draft = sessionStorage.getItem(`draft:${consentId}`);
      if (draft) {
        const d: Draft = JSON.parse(draft);
        setBusy(true);
        try {
          const r = await api.executePayment({
            ipcId: d.ipcId,
            consentId: d.consentId,
            code,
            debtorAccount: { schemeName: "CL", identification: d.debtorAccount },
            creditorAccount: {
              schemeName: "CL",
              identification: d.creditorAccount,
            },
            amount: { amount: d.amount, currency: "CLP" },
            paymentType: "PAYMENT_SINGLE",
            idempotencyKey: crypto.randomUUID(),
          });
          setResult(r);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
          sessionStorage.removeItem(`draft:${consentId}`);
        }
      }
    }
  }, [search]);

  useEffect(() => {
    void run();
  }, [run]);

  async function submit() {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const details = {
        type: "openbanking_payment_initiation" as const,
        paymentType: "PAYMENT_SINGLE" as const,
        debtorAccount: { schemeName: "CL" as const, identification: debtorAccount },
        creditorAccount: { schemeName: "CL" as const, identification: creditorAccount },
        purpose: { text: purpose },
      };
      const auth: AuthorizeResult = await api.authorize(ipcId, details);
      sessionStorage.setItem(
        `draft:${auth.consentId}`,
        JSON.stringify({ consentId: auth.consentId, ipcId, amount, debtorAccount, creditorAccount })
      );
      // Redirect flow: el usuario autoriza en el banco (el PSIP no ve credenciales).
      window.location.href = auth.authorizeUrl;
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>Nuevo pago (TEF)</h1>
      {error && <div className="error">{error}</div>}
      {result && (
        <div className="success">
          Pago iniciado: <strong>{result.paymentId}</strong> · Estado{" "}
          <strong>{result.status}</strong>
        </div>
      )}
      <div className="card">
        <label>Banco de origen (IPC)</label>
        <select value={ipcId} onChange={(e) => setIpcId(e.target.value)}>
          <option value="sim-a">Banco Simulado A</option>
          <option value="sim-b">Banco Simulado B</option>
          <option value="sim-c">Banco Simulado C</option>
        </select>

        <label>Cuenta de origen (cuenta en el banco)</label>
        <input value={debtorAccount} onChange={(e) => setDebtorAccount(e.target.value)} />

        <label>Cuenta de destino</label>
        <input value={creditorAccount} onChange={(e) => setCreditorAccount(e.target.value)} />

        <label>Monto (CLP)</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} />

        <label>Propósito del consentimiento (máx. 300 caracteres, español)</label>
        <textarea
          value={purpose}
          maxLength={300}
          onChange={(e) => setPurpose(e.target.value)}
          rows={3}
        />

        <button disabled={busy} onClick={submit}>
          {busy ? "Redirigiendo al banco..." : "Autorizar y pagar"}
        </button>
        <p className="muted">
          Serás redirigido al banco para autorizar. Portal SFA nunca accede a
          tus credenciales bancarias.
        </p>
      </div>
    </div>
  );
}

export default function PagosPage() {
  return (
    <Suspense fallback={<p className="muted">Cargando...</p>}>
      <PagosContent />
    </Suspense>
  );
}
