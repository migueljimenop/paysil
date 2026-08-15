import type {
  AuthorizationDetails,
  Consent,
  PaymentInitiationResponse,
} from "@paysil/shared";

/**
 * Cliente HTTP de la app móvil hacia el gateway PSIP.
 * En el sandbox interno, el gateway corre en localhost:4100 del host de
 * desarrollo (usar la IP de la máquina desde un dispositivo físico/emulador).
 */
const GATEWAY_URL =
  process.env.EXPO_PUBLIC_GATEWAY_URL ?? "http://10.0.2.2:4100";

export interface AuthorizeResult {
  consentId: string;
  authorizeUrl: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`Gateway ${res.status}: ${await res.text()}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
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

  consents() {
    return request<Consent[]>("/api/consents");
  },

  revokeConsent(id: string) {
    return request<Consent>(`/api/consents/${id}/revoke`, { method: "POST" });
  },
};
