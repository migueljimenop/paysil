/**
 * Estados de un consentimiento según NCG 514 / panel de control del PSIP.
 * El panel debe exponer exactamente estos estados al usuario final.
 */
export type ConsentStatus =
  | "PENDIENTE"
  | "RECHAZADO"
  | "AUTORIZADO"
  | "REVOCADO"
  | "EXPIRADO";

/** Tipo de iniciación de pago cubierto por el SFA. */
export type PaymentType = "PAYMENT_SINGLE" | "PAYMENT_RECURRENT";

/** Periodicidad válida para pagos recurrentes. */
export type RecurringFrequency =
  | "DAILY"
  | "WEEKLY"
  | "MONTHLY"
  | "YEARLY"
  | "CUSTOM";

export interface ConsentPurpose {
  /**
   * Texto libre en español, informativo (no restrictivo).
   * Máximo 300 caracteres. Se muestra al usuario antes de autorizar.
   */
  text: string;
  /** Fecha/hora límite de vigencia del propósito informativo (opcional). */
  expiresAt?: string;
}

/**
 * Rich Authorization Request (RFC 9396): `authorization_details` modelado como
 * acceso para iniciar pagos en nombre del titular de la cuenta del IPC.
 */
export interface AuthorizationDetails {
  type: "openbanking_payment_initiation";
  /** Identificador del permiso/consentimiento creado en el IPC. */
  consent_id?: string;
  paymentType: PaymentType;
  recurringFrequency?: RecurringFrequency;
  recurringMaxAmount?: {
    amount: string;
    currency: "CLP";
  };
  purpose?: ConsentPurpose;
  /** TEF: ordenante -> beneficiario. */
  initiatingParty?: Party;
  debtorAccount?: Account;
  creditorAccount?: Account;
  /** Webhook del PSIP para revocación (SLA ≤ 5 min). */
  revocation_callback_url?: string;
}

export interface Party {
  name: string;
  /** RUT sin puntos ni DV separado (ej. "12345678-5"). */
  taxId?: string;
}

export interface Account {
  /** Código de identificación de cuenta CLABE/CBIC chileno según catálogo. */
  schemeName: "CL" | "IBAN" | "ACCOUNT";
  identification: string;
  bankCode?: string;
}

export interface Consent {
  id: string;
  client_id: string;
  /** Identificador del consentimiento dentro del IPC (exógeno). */
  ipcConsentId?: string;
  ipcId: string;
  authorizationDetails: AuthorizationDetails;
  status: ConsentStatus;
  createdAt: string;
  authorizedAt?: string;
  revokedAt?: string;
  expiresAt?: string;
  /** Auditoría completa de cambios de estado. */
  audit: ConsentAuditEntry[];
}

export interface ConsentAuditEntry {
  at: string;
  from: ConsentStatus;
  to: ConsentStatus;
  actor: "USER" | "PSIP" | "IPC" | "SYSTEM";
  reason: string;
}
