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

export interface AuthorizeResult {
  consentId: string;
  authorizeUrl: string;
}

export interface StoredPayment {
  id: string;
  ipcId: string;
  consentId: string;
  paymentId: string;
  status: string;
  amount: string;
  currency: string;
  paymentType: string;
  createdAt: string;
  updatedAt: string;
}

async function request<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    credentials: "include",
    ...init,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gateway ${res.status}: ${body}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  // ------------------------------------------------------------ Autenticación
  login(username: string, password: string) {
    return request<{ ok: boolean }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  me() {
    return request<{ username: string; sub: string }>("/api/auth/me");
  },

  // ----------------------------------------------------------------- Pagos
  authorize(ipcId: string, details: AuthorizationDetails) {
    return request<AuthorizeResult>("/api/payments/authorize", {
      method: "POST",
      body: JSON.stringify({ ipcId, details }),
    });
  },

  executePayment(input: {
    ipcId: string;
    consentId: string;
    code: string;
    debtorAccount: AuthorizationDetails["debtorAccount"];
    creditorAccount: AuthorizationDetails["creditorAccount"];
    amount: { amount: string; currency: "CLP" };
    paymentType: AuthorizationDetails["paymentType"];
    recurringFrequency?: AuthorizationDetails["recurringFrequency"];
    recurringMaxAmount?: AuthorizationDetails["recurringMaxAmount"];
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
        recurringFrequency: input.recurringFrequency,
        recurringMaxAmount: input.recurringMaxAmount,
      }),
    });
  },

  history() {
    return request<StoredPayment[]>("/api/payments/history");
  },

  // ---------------------------------------------------------- Consentimientos
  consents() {
    return request<Consent[]>("/api/consents");
  },

  revokeConsent(id: string) {
    return request<Consent>(`/api/consents/${id}/revoke`, { method: "POST" });
  },

  paymentStatus(ipcId: string, paymentId: string) {
    return request<PaymentStatusResponse>(
      `/api/payments/${ipcId}/${paymentId}/status`
    );
  },
};
