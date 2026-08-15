import type {
  AuthorizationDetails,
  Consent,
  PaymentInitiationResponse,
  PaymentStatusResponse,
} from "@paysil/shared";

/**
 * Cliente HTTP de la app web hacia el gateway PSIP.
 * En el sandbox interno el gateway corre en http://localhost:4100.
 * En producción la URL se sirve por HTTPS + mTLS al final.
 */
const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL ?? "http://localhost:4100";

async function request<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gateway ${res.status}: ${body}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface AuthorizeResult {
  consentId: string;
  authorizeUrl: string;
}

export const api = {
  /** Paso 1: solicita autorización (crea consentimiento + URL de redirect). */
  authorize(ipcId: string, details: AuthorizationDetails) {
    return request<AuthorizeResult>("/api/payments/authorize", {
      method: "POST",
      body: JSON.stringify({ ipcId, details }),
    });
  },

  /** Paso 2: ejecuta el pago con el code devuelto por el banco. */
  executePayment(input: {
    ipcId: string;
    consentId: string;
    code: string;
    debtorAccount: AuthorizationDetails["debtorAccount"];
    creditorAccount: AuthorizationDetails["creditorAccount"];
    amount: { amount: string; currency: "CLP" };
    paymentType: AuthorizationDetails["paymentType"];
    idempotencyKey: string;
  }) {
    return request<PaymentInitiationResponse>("/api/payments/execute", {
      method: "POST",
      headers: { "Idempotency-Key": input.idempotencyKey },
      body: JSON.stringify({
        ipcId: input.ipcId,
        consentId: input.consentId,
        code: input.code,
        debtorAccount: input.debtorAccount,
        creditorAccount: input.creditorAccount,
        amount: input.amount,
        paymentType: input.paymentType,
      }),
    });
  },

  /** Panel de consentimientos. */
  consents() {
    return request<Consent[]>("/api/consents");
  },

  /** Revoca un consentimiento desde el PSIP. */
  revokeConsent(id: string) {
    return request<Consent>(`/api/consents/${id}/revoke`, { method: "POST" });
  },

  /** Estado de un pago. */
  paymentStatus(ipcId: string, paymentId: string) {
    return request<PaymentStatusResponse>(
      `/api/payments/${ipcId}/${paymentId}/status`
    );
  },
};
