import {
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  UnauthorizedException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type {
  PaymentInitiationRequest,
  PaymentInitiationResponse,
  PaymentStatusResponse,
  PaymentType,
} from "@paysil/shared";
import { buildIsoMessageId } from "@paysil/shared";
import { StoreService } from "../state/store.service";
import { SigningService } from "../state/signing.service";

/**
 * Iniciación de pagos (TEF) e idempotencia. La clave de idempotencia es
 * obligatoria y los duplicados se rechazan con 409.
 */
@Controller()
export class PaymentsController {
  constructor(
    private readonly store: StoreService,
    private readonly signing: SigningService
  ) {}

  @Post("/payments")
  async initiatePayment(
    @Headers("Idempotency-Key") idempotencyKey: string | undefined,
    @Headers("authorization") authorization: string | undefined,
    @Body() req: PaymentInitiationRequest
  ): Promise<PaymentInitiationResponse> {
    if (!idempotencyKey) {
      throw new UnprocessableEntityException(
        "Header Idempotency-Key es obligatorio"
      );
    }
    // Autenticación del token del PSIP (JWT no opaco).
    if (!authorization || !authorization.startsWith("Bearer ")) {
      throw new UnauthorizedException("Token de acceso requerido");
    }

    const consent = this.store.findConsent(req.consentId);
    if (!consent || consent.status !== "AUTORIZADO") {
      throw new UnprocessableEntityException(
        "Consentimiento no autorizado o inexistente"
      );
    }

    const payment = this.store.recordPayment({
      consentId: req.consentId,
      idempotencyKey,
      amount: req.amount?.amount ?? "",
    });

    if (!payment) {
      // Duplicado detectado por la clave de idempotencia.
      const dup = this.store.recordPayment({
        consentId: req.consentId,
        idempotencyKey,
        amount: req.amount?.amount ?? "",
      });
      if (dup) {
        return {
          paymentId: dup.paymentId,
          status: dup.status,
          createdAt: dup.createdAt,
          iso20022MessageId: dup.iso20022MessageId,
        };
      }
      throw new ConflictException("Clave de idempotencia duplicada");
    }

    return {
      paymentId: payment.paymentId,
      status: payment.status,
      createdAt: payment.createdAt,
      iso20022MessageId: buildIsoMessageId(idempotencyKey),
    };
  }

  @Get("/payments/:paymentId")
  getPayment(@Param("paymentId") paymentId: string): PaymentStatusResponse {
    const p = this.store.findPayment(paymentId);
    if (!p) {
      throw new UnprocessableEntityException("Pago no encontrado");
    }
    return {
      paymentId: p.paymentId,
      status: p.status,
      updatedAt: p.updatedAt,
    };
  }

  /**
   * Revocación de consentimiento solicitada por el PSIP (Grant Management).
   * En un banco real aquí se publica un evento que dispara el webhook.
   */
  @Post("/consents/:consentId/revocations")
  revoke(@Param("consentId") consentId: string) {
    const ok = this.store.revokeConsent(consentId);
    if (!ok) {
      throw new UnprocessableEntityException("Consentimiento no encontrado");
    }
    void this.emitRevocationWebhook(consentId);
    return;
  }

  /**
   * Simula la notificación por webhook al PSIP (SLA ≤ 5 min).
   * Busca el consentimiento para obtener la callback URL del PSIP.
   */
  private async emitRevocationWebhook(consentId: string) {
    const consent = this.store.findConsent(consentId);
    if (!consent) return;
    // En el simulador, la callback del PSIP es fija (configurable por env).
    const callback =
      process.env.REVOCATION_CALLBACK_URL ?? "http://localhost:4100/webhooks";
    const payload = {
      eventType: "CONSENT_REVOKED",
      consentId,
      revokedAt: new Date().toISOString(),
      reason: "Revocación por el titular desde el PSIP",
    };
    const signature = await this.signing.sign(payload);
    try {
      await fetch(`${callback}/consent-revoked`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, signature }),
      });
    } catch {
      // noop: el simulador no debe romper el flujo si el PSIP no responde.
    }
  }
}
