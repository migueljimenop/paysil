import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import * as https from "https";
import type {
  Account,
  AuthorizationDetails,
  PaymentInitiationRequest,
  PaymentInitiationResponse,
  PaymentStatusResponse,
  ResolvedParticipant,
} from "@paysil/shared";
import { DirectoryClient } from "../directory/directory.client";
import { ConsentsService } from "../consents/consents.service";
import { SecurityService } from "../security/security.service";
import { StorageService, type StoredPayment } from "../storage/storage.service";

interface TokenBundle {
  access_token: string;
  token_type: string;
}

/**
 * Orquestador de iniciación de pagos del PSIP.
 * - Registro dinámico (DCR) ante cada IPC.
 * - Construcción de la solicitud de autorización con RAR (redirect flow).
 * - Canje de código por token JWT (no opaco).
 * - Envío de la TEF (single/recurrente) con clave de idempotencia y firma.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly directory: DirectoryClient,
    private readonly consents: ConsentsService,
    private readonly security: SecurityService,
    private readonly storage: StorageService
  ) {}

  /** Llamada HTTPS con mTLS hacia un IPC del sandbox. */
  private async request(
    url: string,
    opts: { method: string; headers?: Record<string, string>; body?: unknown }
  ): Promise<{ status: number; body: unknown }> {
    const agent = this.security.createMtlsAgent();
    const body =
      typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body ?? {});
    return new Promise((resolve, reject) => {
      const req = https.request(
        url,
        {
          method: opts.method,
          agent,
          headers: {
            "content-type": "application/json",
            ...(opts.headers ?? {}),
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (c) => chunks.push(c as Buffer));
          res.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            let parsed: unknown = text;
            try {
              parsed = text ? JSON.parse(text) : null;
            } catch {
              /* noop */
            }
            resolve({ status: res.statusCode ?? 0, body: parsed });
          });
        }
      );
      req.on("error", reject);
      if (opts.body) req.write(body);
      req.end();
    });
  }

  /** Registro dinámico de cliente ante un IPC. */
  async registerClient(p: ResolvedParticipant): Promise<{ client_id: string; client_secret: string }> {
    const url = this.directory.endpointOf(p, "DCR")!;
    const res = await this.request(url, {
      method: "POST",
      body: {
        redirect_uris: ["http://localhost:4100/api/auth/callback"],
        token_endpoint_auth_method: "client_secret_basic",
        grant_types: ["authorization_code"],
        response_types: ["code"],
      },
    });
    return res.body as { client_id: string; client_secret: string };
  }

  /**
   * Paso 1 del flujo: crea el consentimiento (PENDIENTE), registra el cliente
   * y devuelve la URL de autorización (redirect flow) hacia el IPC.
   */
  async createAuthorization(ipcId: string, input: {
    details: AuthorizationDetails;
    subject: string;
  }): Promise<{ consentId: string; authorizeUrl: string }> {
    const p = this.directory.resolveParticipant(ipcId);
    if (!p) throw new Error(`IPC ${ipcId} no habilitado en el Directorio`);

    const client = await this.registerClient(p);
    const consent = this.consents.create({
      clientId: client.client_id,
      ipcId,
      details: input.details,
    });

    // Request object con RAR (RFC 9396): firmado en producción.
    const requestObject = Buffer.from(
      JSON.stringify({ authorization_details: input.details })
    ).toString("base64url");

    const authorizeEndpoint = this.directory.endpointOf(p, "AUTHORIZE")!;
    const redirectUri = "http://localhost:4100/api/auth/callback";
    const state = randomUUID();
    const url = new URL(authorizeEndpoint);
    url.searchParams.set("client_id", client.client_id);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", "openid payment_initiation");
    url.searchParams.set("state", state);
    url.searchParams.set("request", requestObject);
    url.searchParams.set("consent_id", consent.id);

    return { consentId: consent.id, authorizeUrl: url.toString() };
  }

  /**
   * Paso 2: canjea el `code` por token y ejecuta el pago con idempotencia.
   * Llamado tras el redirect back del IPC.
   */
  async executePayment(
    ipcId: string,
    code: string,
    request: PaymentInitiationRequest
  ): Promise<PaymentInitiationResponse> {
    const p = this.directory.resolveParticipant(ipcId);
    if (!p) throw new Error(`IPC ${ipcId} no habilitado`);

    const client = await this.registerClient(p);
    const tokenUrl = this.directory.endpointOf(p, "TOKEN")!;
    const tokenRes = await this.request(tokenUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: client.client_id,
        client_secret: client.client_secret,
      }).toString(),
    });
    const token = tokenRes.body as TokenBundle;
    if (!token.access_token) {
      throw new Error("No se pudo obtener token de acceso del IPC");
    }

    const paymentUrl = this.directory.endpointOf(p, "PAYMENT_INITIATION")!;
    const idempotencyKey = request.idempotencyKey ?? randomUUID();
    // El consentId que enviamos al IPC es el del propio IPC (el `code`
    // devuelto en el redirect). El consentId interno del PSIP se usa solo
    // para el panel/auditoría.
    const ipcConsentId = code;
    const res = await this.request(paymentUrl, {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
        authorization: `Bearer ${token.access_token}`,
      },
      body: { ...request, idempotencyKey, consentId: ipcConsentId },
    });

    this.consents.transition(request.consentId, "AUTORIZADO", "USER", "Pago autorizado");
    const response = res.body as PaymentInitiationResponse;
    this.storage.upsertPayment({
      id: response.paymentId,
      ipcId,
      consentId: request.consentId,
      paymentId: response.paymentId,
      status: response.status,
      amount: request.amount.amount,
      currency: request.amount.currency,
      paymentType: request.paymentType,
      createdAt: response.createdAt,
      updatedAt: response.createdAt,
    });
    return response;
  }

  /** Historial persistido de transferencias. */
  history(): StoredPayment[] {
    return this.storage.listPayments();
  }

  /** Consulta el estado de un pago. */
  async status(
    ipcId: string,
    paymentId: string
  ): Promise<PaymentStatusResponse> {
    const p = this.directory.resolveParticipant(ipcId);
    if (!p) throw new Error(`IPC ${ipcId} no habilitado`);
    const url = this.directory.endpointOf(p, "PAYMENT_STATUS")!.replace(
      "{paymentId}",
      paymentId
    );
    const res = await this.request(url, { method: "GET" });
    return res.body as PaymentStatusResponse;
  }

  /** Flujo end-to-end programático (usado por la suite de pruebas y demos). */
  async initiatePaymentDirect(
    ipcId: string,
    input: {
      debtorAccount: Account;
      creditorAccount: Account;
      amount: { amount: string; currency: "CLP" };
      paymentType: AuthorizationDetails["paymentType"];
      idempotencyKey?: string;
    }
  ): Promise<{ consentId: string; response: PaymentInitiationResponse }> {
    const auth = await this.createAuthorization(ipcId, {
      subject: "test-user",
      details: {
        type: "openbanking_payment_initiation",
        paymentType: input.paymentType,
        debtorAccount: input.debtorAccount,
        creditorAccount: input.creditorAccount,
        purpose: {
          text: "Autorizo a Portal SFA a iniciar pagos desde mi cuenta.",
        },
      },
    });

    // Seguimos el redirect del simulador para obtener el code de autorización.
    const code = await this.followRedirectForCode(auth.authorizeUrl);
    const response = await this.executePayment(ipcId, code, {
      idempotencyKey: input.idempotencyKey ?? randomUUID(),
      consentId: auth.consentId,
      debtor: { name: "Juan Pérez", taxId: "11111111-1" },
      debtorAccount: input.debtorAccount,
      creditor: { name: "María Soto", taxId: "22222222-2" },
      creditorAccount: input.creditorAccount,
      amount: input.amount,
      paymentType: input.paymentType,
    });
    return { consentId: auth.consentId, response };
  }

  private async followRedirectForCode(url: string): Promise<string> {
    const agent = this.security.createMtlsAgent();
    return new Promise((resolve, reject) => {
      const req = https.request(
        url,
        { method: "GET", agent },
        (res) => {
          const location = (res.headers.location ?? "").toString();
          if (!location || (res.statusCode ?? 0) >= 400) {
            reject(
              new Error(
                `Redirect esperado en /authorize pero status=${res.statusCode} location="${location}"`
              )
            );
            return;
          }
          try {
            const parsed = new URL(location);
            const code = parsed.searchParams.get("code");
            if (!code) reject(new Error("No se recibió code en el redirect"));
            else resolve(code);
          } catch (err) {
            reject(err as Error);
          }
        }
      );
      req.on("error", reject);
      req.end();
    });
  }
}
