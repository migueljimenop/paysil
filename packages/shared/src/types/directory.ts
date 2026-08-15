/**
 * Modelo del Directorio de Participantes (DP) de la CMF.
 * Fuente única de verdad sobre IPC habilitados: endpoints y certificados.
 * El PSIP mantiene una copia local sincronizada.
 */
export type ParticipantRole = "IPI" | "IPC" | "PSBI" | "PSIP";

export interface ParticipantCertificate {
  /** cert X.509v3 EV en PEM. */
  pem: string;
  /** fingerprint SHA-256 del cert. */
  thumbprint: string;
  expiresAt: string;
  /** uso: "mTLS" | "SIGNING" | "BOTH". */
  usage: "mTLS" | "SIGNING" | "BOTH";
}

export interface ParticipantEndpoint {
  /** Operación cubierta por el endpoint. */
  operation:
    | "DCR"
    | "AUTHORIZE"
    | "TOKEN"
    | "PAYMENT_INITIATION"
    | "PAYMENT_STATUS"
    | "WEBHOOK_RECEIVE";
  url: string;
}

export interface Participant {
  participantId: string;
  /** nombre institucional. */
  name: string;
  /** rol(es) dentro del SFA. */
  roles: ParticipantRole[];
  /** estado de habilitación. */
  status: "ACTIVE" | "SUSPENDED";
  endpoints: ParticipantEndpoint[];
  certificates: ParticipantCertificate[];
  /** cumplimiento de estándares (informacional). */
  standards: {
    openapi: string;
    fapiProfile: string;
    mTlsVersion: string;
    available: boolean;
  };
}

export interface DirectorySnapshot {
  version: number;
  generatedAt: string;
  participants: Participant[];
}

/** Vista mínima usada por el gateway para conectarse a un IPC. */
export interface ResolvedParticipant {
  participantId: string;
  name: string;
  endpoints: ParticipantEndpoint[];
  certificates: ParticipantCertificate[];
}
