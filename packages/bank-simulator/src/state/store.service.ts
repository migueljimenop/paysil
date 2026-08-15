import { Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import type { ConsentStatus, PaymentStatus } from "@paysil/shared";

/** Consentimiento registrado en el IPC (con consent_id propio). */
export interface SimConsent {
  consentId: string;
  clientId: string;
  subject: string;
  paymentType: string;
  status: ConsentStatus;
  debtorAccountId: string;
  createdAt: string;
  revokedAt?: string;
}

export interface SimPayment {
  paymentId: string;
  consentId: string;
  idempotencyKey: string;
  amount: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  iso20022MessageId: string;
}

/**
 * Estado en memoria del banco simulado. Solo para pruebas.
 */
@Injectable()
export class StoreService {
  /** client_id -> client secret (registro dinámico). */
  clients = new Map<string, { clientSecret: string; redirectUris: string[] }>();
  consents: SimConsent[] = [];
  payments: SimPayment[] = [];
  /** idempotencyKey -> paymentId (dedupe). */
  private idempotency = new Map<string, string>();

  registerClient(redirectUris: string[]): {
    clientId: string;
    clientSecret: string;
  } {
    const clientId = randomUUID();
    const clientSecret = randomUUID();
    this.clients.set(clientId, { clientSecret, redirectUris });
    return { clientId, clientSecret };
  }

  authenticateClient(clientId: string, clientSecret: string): boolean {
    const c = this.clients.get(clientId);
    return !!c && c.clientSecret === clientSecret;
  }

  createConsent(input: {
    clientId: string;
    subject: string;
    paymentType: string;
    debtorAccountId: string;
  }): SimConsent {
    const consent: SimConsent = {
      consentId: randomUUID(),
      clientId: input.clientId,
      subject: input.subject,
      paymentType: input.paymentType,
      status: "AUTORIZADO",
      debtorAccountId: input.debtorAccountId,
      createdAt: new Date().toISOString(),
    };
    this.consents.push(consent);
    return consent;
  }

  findConsent(consentId: string): SimConsent | undefined {
    return this.consents.find((c) => c.consentId === consentId);
  }

  revokeConsent(consentId: string): boolean {
    const c = this.findConsent(consentId);
    if (!c) return false;
    c.status = "REVOCADO";
    c.revokedAt = new Date().toISOString();
    return true;
  }

  /** Registra un pago con dedupe por idempotencyKey. Devuelve null si duplicado. */
  recordPayment(input: {
    consentId: string;
    idempotencyKey: string;
    amount: string;
  }): SimPayment | null {
    const existing = this.idempotency.get(input.idempotencyKey);
    if (existing) {
      return this.payments.find((p) => p.paymentId === existing) ?? null;
    }
    const payment: SimPayment = {
      paymentId: randomUUID(),
      consentId: input.consentId,
      idempotencyKey: input.idempotencyKey,
      amount: input.amount,
      status: "ACCEPTED",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      iso20022MessageId: `PSFA-${randomUUID().replace(/-/g, "")}`,
    };
    this.payments.push(payment);
    this.idempotency.set(input.idempotencyKey, payment.paymentId);
    return payment;
  }

  findPayment(paymentId: string): SimPayment | undefined {
    return this.payments.find((p) => p.paymentId === paymentId);
  }
}
