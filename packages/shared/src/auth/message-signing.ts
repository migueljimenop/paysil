/**
 * FAPI 2.0 Message Signing: firma y verificación de mensajes (JWS compact)
 * para no repudio en la comunicación PSIP <-> IPC.
 *
 * En Fase 1 usamos JWS con `jose` (EC P-256, `ES256`). En producción el
 * algoritmo y las claves se derivan de los certificados EV X.509v3.
 */
import { SignJWT, jwtVerify, importJWK, type JWK } from "jose";

export interface MessageSigner {
  /** key kid que identifica la clave pública. */
  kid: string;
  /** JWK privada para firmar. */
  privateKey: JWK;
}

export interface MessageVerifier {
  /** JWK pública para verificar. */
  publicKey: JWK;
}

const ALG = "ES256";

/** Firma un payload (objeto JSON) en JWS compact. */
export async function signMessage(
  signer: MessageSigner,
  payload: Record<string, unknown>
): Promise<string> {
  const key = await importJWK(signer.privateKey, ALG);
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: ALG, kid: signer.kid, typ: "JWT" })
    .setIssuedAt()
    .setIssuer(signer.kid)
    .sign(key);
}

/** Verifica un JWS y devuelve el payload decodificado. Lanza si inválido. */
export async function verifyMessage(
  verifier: MessageVerifier,
  token: string
): Promise<Record<string, unknown>> {
  const key = await importJWK(verifier.publicKey, ALG);
  const { payload } = await jwtVerify(token, key);
  return payload as unknown as Record<string, unknown>;
}

/**
 * Verificación conveniente para webhooks: permite pasar la clave pública del
 * IPC emisor (obtenida desde el Directorio de Participantes).
 */
export function createVerifier(publicJwk: JWK): MessageVerifier {
  return { publicKey: publicJwk };
}

export function createSigner(kid: string, privateJwk: JWK): MessageSigner {
  return { kid, privateKey: privateJwk };
}
