import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { Response } from "express";
import type {
  AuthorizationDetails,
  ClientRegistrationResponse,
  TokenResponse,
} from "@paysil/shared";
import { parseAuthorizationDetails } from "@paysil/shared";
import { StoreService } from "../state/store.service";
import { SigningService } from "../state/signing.service";

/**
 * Autenticación/autorización del IPC: Dynamic Client Registration (RFC 7591),
 * autorización OIDC con RAR (RFC 9396) y token JWT no opaco.
 */
@Controller()
export class AuthController {
  constructor(
    private readonly store: StoreService,
    private readonly signing: SigningService
  ) {}

  // ------------------------------------------------ Dynamic Client Registration
  @Post("/register")
  register(@Body() body: Record<string, unknown>): ClientRegistrationResponse {
    const redirectUris = (body.redirect_uris ?? []) as string[];
    const { clientId, clientSecret } = this.store.registerClient(redirectUris);
    return {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_secret: clientSecret,
      client_secret_expires_at: 0,
      redirect_uris: redirectUris,
      jwks: this.signing.getJwks(),
      token_endpoint_auth_method: "client_secret_basic",
    };
  }

  @Get("/register/:clientId")
  getRegistration(@Param("clientId") clientId: string) {
    const c = this.store.clients.get(clientId);
    if (!c) throw new UnauthorizedException("Cliente no registrado");
    return { client_id: clientId, redirect_uris: c.redirectUris };
  }

  @Get("/.well-known/openid-configuration")
  discovery() {
    return {
      issuer: this.signing.getIssuer(),
      authorization_endpoint: `${this.signing.getIssuer()}/authorize`,
      token_endpoint: `${this.signing.getIssuer()}/oauth/token`,
      jwks_uri: `${this.signing.getIssuer()}/jwks`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
    };
  }

  @Get("/jwks")
  jwks() {
    return this.signing.getJwks();
  }

  // ------------------------------------------------------------ Autorización
  /**
   * Endpoint de autorización (redirect flow). En el simulador, en vez de una
   * pantalla real, autoriza de inmediato y redirige al PSIP con el `code`.
   * El usuario "autentica" en el banco: el PSIP nunca ve sus credenciales.
   */
  @Get("/authorize")
  authorize(
    @Query("request") requestJwt: string,
    @Query("redirect_uri") redirectUri: string,
    @Query("client_id") clientId: string,
    @Query("state") state: string,
    @Res() res: Response
  ) {
    // En un banco real aquí se valida el request object firmado y la sesión.
    let authorizationDetails: AuthorizationDetails | undefined;
    if (requestJwt) {
      try {
        // El request object puede ser un JWT firmado (header.payload.sig) o,
        // en el simulador, un simple payload base64url con el RAR.
        const segments = requestJwt.split(".");
        const payloadSegment = segments.length >= 3 ? segments[1] : segments[0];
        const decoded = Buffer.from(payloadSegment, "base64url").toString("utf8");
        const parsed = JSON.parse(decoded);
        authorizationDetails = parseAuthorizationDetails(
          parsed.authorization_details
        );
      } catch {
        throw new UnauthorizedException("request object inválido");
      }
    }

    const consent = this.store.createConsent({
      clientId,
      subject: "sim-user-rut-11111111-1",
      paymentType: authorizationDetails?.paymentType ?? "PAYMENT_SINGLE",
      debtorAccountId: authorizationDetails?.debtorAccount?.identification ?? "",
    });

    const target = new URL(redirectUri || "http://localhost:4100/auth/callback");
    target.searchParams.set("code", consent.consentId);
    target.searchParams.set("state", state ?? "");
    const psipConsentId = (res.req.query as Record<string, string>)["consent_id"];
    if (psipConsentId) target.searchParams.set("consentId", psipConsentId);
    return res.redirect(302, target.toString());
  }

  // ------------------------------------------------------------------- Token
  @Post("/oauth/token")
  async token(
    @Body() body: Record<string, string>
  ): Promise<TokenResponse> {
    if (body.grant_type !== "authorization_code") {
      throw new UnauthorizedException("grant_type no soportado");
    }
    const clientId = body.client_id ?? "";
    if (!this.store.authenticateClient(clientId, body.client_secret ?? "")) {
      throw new UnauthorizedException("credenciales de cliente inválidas");
    }
    const consent = this.store.findConsent(body.code ?? "");
    if (!consent) {
      throw new UnauthorizedException("code inválido o expirado");
    }

    const accessToken = await this.signing.issueAccessToken({
      sub: consent.subject,
      client_id: clientId,
      consent_id: consent.consentId,
      scope: "openid payment_initiation",
      authorization_details: {
        type: "openbanking_payment_initiation",
        consent_id: consent.consentId,
        paymentType: consent.paymentType,
        debtorAccount: {
          schemeName: "CL",
          identification: consent.debtorAccountId,
        },
      },
    });

    return {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: 3600,
      scope: "openid payment_initiation",
    };
  }
}
