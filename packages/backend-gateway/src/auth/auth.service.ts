import { Injectable, UnauthorizedException } from "@nestjs/common";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";

/**
 * Autenticación del usuario final en el PSIP.
 *
 * Emite una sesión JWT (HS256, firmada con JWT_SIGNING_SECRET) que se entrega
 * como cookie httpOnly. En producción este flujo se integraría con el propio
 * OIDC del PSIP (identity provider), manteniendo el redirect flow hacia el IPC.
 *
 * Los usuarios son de prueba para el sandbox interno.
 */
@Injectable()
export class AuthService {
  private readonly secret: Uint8Array;
  private readonly cookieName = "sfa_session";

  constructor() {
    this.secret = new TextEncoder().encode(
      process.env.JWT_SIGNING_SECRET ?? "dev-only-session-secret"
    );
  }

  getCookieName(): string {
    return this.cookieName;
  }

  /** Valida credenciales (mock) y devuelve un JWT de sesión. */
  async login(username: string, password: string): Promise<string> {
    const users = JSON.parse(
      process.env.MOCK_USERS ??
        JSON.stringify({ demo: "demo123", juan: "1234" })
    ) as Record<string, string>;
    if (!users[username] || users[username] !== password) {
      throw new UnauthorizedException("Credenciales inválidas");
    }
    return new SignJWT({ username })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuer("portal-sfa-gateway")
      .setSubject(username)
      .setIssuedAt()
      .setExpirationTime("8h")
      .sign(this.secret);
  }

  /** Verifica un JWT de sesión y devuelve el payload (usuario). */
  async verify(token: string): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: "portal-sfa-gateway",
      });
      return payload;
    } catch {
      throw new UnauthorizedException("Sesión inválida o expirada");
    }
  }
}
