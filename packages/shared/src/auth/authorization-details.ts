import type { AuthorizationDetails } from "../types/consent";

/**
 * Utilidades para Rich Authorization Requests (RFC 9396).
 * El `authorization_details` va embebido en el request JWT del flujo
 * de autorización y también en el token de acceso JWT (no opaco), de modo
 * que el recurso (IPC) pueda leer el detalle de autorización directamente.
 */

export const AUTHORIZATION_DETAILS_TYPE = "openbanking_payment_initiation";

/** Máximo de caracteres del campo informativo `purpose.text` (NCG 514). */
export const PURPOSE_MAX_LENGTH = 300;

/** Valida y normaliza los detalles de autorización antes de enviarlos. */
export function buildAuthorizationDetails(
  input: AuthorizationDetails
): AuthorizationDetails {
  if (!input.debtorAccount || !input.creditorAccount) {
    throw new Error("authorization_details requiere debtorAccount y creditorAccount");
  }
  const purpose = input.purpose;
  if (purpose && purpose.text.length > PURPOSE_MAX_LENGTH) {
    throw new Error(
      `purpose excede el máximo de ${PURPOSE_MAX_LENGTH} caracteres`
    );
  }
  if (purpose && purpose.text.trim().length === 0) {
    throw new Error("purpose no puede ser vacío");
  }
  return {
    type: AUTHORIZATION_DETAILS_TYPE,
    paymentType: input.paymentType,
    recurringFrequency: input.recurringFrequency,
    recurringMaxAmount: input.recurringMaxAmount,
    purpose,
    initiatingParty: input.initiatingParty,
    debtorAccount: input.debtorAccount,
    creditorAccount: input.creditorAccount,
    revocation_callback_url: input.revocation_callback_url,
  };
}

/**
 * Valida que un `authorization_details` leído del JWT/token sea del tipo
 * esperado y tenga forma correcta. Lanza si no pasa.
 */
export function parseAuthorizationDetails(
  value: unknown
): AuthorizationDetails {
  if (!value || typeof value !== "object") {
    throw new Error("authorization_details ausente o inválido");
  }
  const d = value as AuthorizationDetails;
  if (d.type !== AUTHORIZATION_DETAILS_TYPE) {
    throw new Error(
      `tipo de authorization_details no soportado: ${d.type}`
    );
  }
  if (!d.debtorAccount || !d.creditorAccount || !d.paymentType) {
    throw new Error(
      "authorization_details incompleto: requiere paymentType y cuentas"
    );
  }
  if (d.purpose && d.purpose.text.length > PURPOSE_MAX_LENGTH) {
    throw new Error("purpose excede el máximo permitido");
  }
  return d;
}
