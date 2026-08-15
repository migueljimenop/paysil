import type { Account, Party, PaymentType } from "./consent";

export type PaymentStatus =
  | "ACCEPTED"
  | "PENDING"
  | "REJECTED"
  | "EXECUTED"
  | "SETTLED"
  | "FAILED"
  | "CANCELLED";

/** Transferencia Electrónica de Fondos (TEF). */
export interface TransferInstruction {
  paymentType: PaymentType;
  debtor: Party;
  debtorAccount: Account;
  creditor: Party;
  creditorAccount: Account;
  amount: {
    amount: string;
    currency: "CLP";
  };
  /** Concepto del pago. */
  remittanceInformation?: string;
  /** Solo para recurrentes. */
  recurringFrequency?: string;
  recurringMaxAmount?: { amount: string; currency: "CLP" };
}

/** Solicitud de iniciación de pago enviada al IPC. */
export interface PaymentInitiationRequest {
  /** Clave de idempotencia única por solicitud (obligatoria, FAPI2.0). */
  idempotencyKey: string;
  /** id del consentimiento/autorización vigente. */
  consentId: string;
  /** RUT del titular (end-user), usado por el IPC para resolver la cuenta. */
  debtor: Party;
  debtorAccount: Account;
  creditor: Party;
  creditorAccount: Account;
  amount: { amount: string; currency: "CLP" };
  remittanceInformation?: string;
  paymentType: PaymentType;
  recurringFrequency?: string;
  recurringMaxAmount?: { amount: string; currency: "CLP" };
}

export interface PaymentInitiationResponse {
  paymentId: string;
  status: PaymentStatus;
  createdAt: string;
  /** Mensaje pacs.008 generado (trazabilidad). */
  iso20022MessageId: string;
}

export interface PaymentStatusResponse {
  paymentId: string;
  status: PaymentStatus;
  /** detalle de rechazo si aplica. */
  statusReason?: string;
  updatedAt: string;
}

/** Notificación webhook enviada por el IPC al PSIP. */
export interface PaymentWebhookEvent {
  eventType: "PAYMENT_STATUS" | "CONSENT_REVOKED";
  paymentId?: string;
  consentId?: string;
  status?: PaymentStatus;
  revokedAt?: string;
  reason?: string;
  /** Firma FAPI2.0 message signing para no repudio. */
  signature: string;
  headers?: Record<string, string>;
}
