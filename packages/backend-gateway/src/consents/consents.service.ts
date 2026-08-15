import { Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import type {
  AuthorizationDetails,
  Consent,
  ConsentStatus,
} from "@paysil/shared";
import { buildAuthorizationDetails } from "@paysil/shared";

/**
 * Panel de consentimientos del PSIP: guarda el estado completo
 * (Pendiente/Rechazado/Autorizado/Revocado/Expirado) y auditoría de cambios.
 */
@Injectable()
export class ConsentsService {
  private consents = new Map<string, Consent>();

  list(): Consent[] {
    return Array.from(this.consents.values()).sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt)
    );
  }

  get(id: string): Consent | undefined {
    return this.consents.get(id);
  }

  create(input: {
    clientId: string;
    ipcId: string;
    details: AuthorizationDetails;
  }): Consent {
    const consent: Consent = {
      id: randomUUID(),
      client_id: input.clientId,
      ipcId: input.ipcId,
      authorizationDetails: buildAuthorizationDetails(input.details),
      status: "PENDIENTE",
      createdAt: new Date().toISOString(),
      audit: [
        {
          at: new Date().toISOString(),
          from: "PENDIENTE",
          to: "PENDIENTE",
          actor: "USER",
          reason: "Consentimiento creado por el usuario",
        },
      ],
    };
    this.consents.set(consent.id, consent);
    return consent;
  }

  /** Actualiza el estado del consentimiento registrando auditoría. */
  transition(
    id: string,
    to: ConsentStatus,
    actor: Consent["audit"][number]["actor"],
    reason: string
  ): Consent | undefined {
    const c = this.consents.get(id);
    if (!c) return undefined;
    const from = c.status;
    c.status = to;
    if (to === "AUTORIZADO") c.authorizedAt = new Date().toISOString();
    if (to === "REVOCADO") c.revokedAt = new Date().toISOString();
    c.audit.push({
      at: new Date().toISOString(),
      from,
      to,
      actor,
      reason,
    });
    return c;
  }
}
