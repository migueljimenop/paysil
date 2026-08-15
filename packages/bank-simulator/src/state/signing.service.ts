import { Injectable } from "@nestjs/common";
import { generateKeyPairSync, randomUUID } from "crypto";
import type { JWK } from "jose";
import { SignJWT, importJWK } from "jose";

/**
 * Firma de mensajes (FAPI 2.0) y emisión de tokens JWT (no opacos) del IPC.
 * Clave EC P-256 de desarrollo generada en memoria. En producción se usa la
 * clave del certificado EV.
 */
@Injectable()
export class SigningService {
  readonly kid = `sim-${randomUUID().slice(0, 8)}`;
  private readonly jwk: JWK;
  private readonly publicJwk: JWK;

  constructor() {
    const { publicKey, privateKey } = generateKeyPairSync("ec", {
      namedCurve: "P-256",
    });
    const pub = publicKey.export({ format: "jwk" });
    const priv = privateKey.export({ format: "jwk" });
    this.publicJwk = { ...(pub as JWK), kid: this.kid, alg: "ES256" };
    this.jwk = { ...(priv as JWK), kid: this.kid, alg: "ES256" };
  }

  getJwks() {
    return { keys: [this.publicJwk] };
  }

  /** Emite un token JWT no opaco con `authorization_details` (RAR). */
  async issueAccessToken(payload: Record<string, unknown>): Promise<string> {
    const key = await importJWK(this.jwk, "ES256");
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "ES256", kid: this.kid, typ: "at+jwt" })
      .setIssuer(this.getIssuer())
      .setIssuedAt()
      .setExpirationTime("1h")
      .setSubject(String(payload.sub ?? ""))
      .sign(key);
  }

  /** Firma un payload para no repudio (FAPI 2.0 Message Signing). */
  async sign(payload: Record<string, unknown>): Promise<string> {
    const key = await importJWK(this.jwk, "ES256");
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "ES256", kid: this.kid, typ: "JWT" })
      .setIssuedAt()
      .setIssuer(this.getIssuer())
      .sign(key);
  }

  getIssuer(): string {
    return `https://localhost:${process.env.PORT ?? 4300}`;
  }
}
