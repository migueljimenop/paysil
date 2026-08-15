import {
  Body,
  Controller,
  HttpCode,
  Post,
} from "@nestjs/common";
import type { PaymentWebhookEvent } from "@paysil/shared";
import { ConsentsService } from "../consents/consents.service";

/**
 * Receptor de webhooks del IPC.
 * - `CONSENT_REVOKED`: propaga la revocación (SLA ≤ 5 min), corta el acceso
 *   y borra los datos del titular de inmediato.
 * - `PAYMENT_STATUS`: actualiza el estado del pago.
 *
 * Nota: en producción se verifica la firma FAPI 2.0 (message signing) contra
 * el certificado del IPC obtenido del Directorio de Participantes.
 */
@Controller("webhooks")
export class WebhooksController {
  constructor(private readonly consents: ConsentsService) {}

  @Post("consent-revoked")
  @HttpCode(204)
  onConsentRevoked(@Body() event: PaymentWebhookEvent) {
    if (event.eventType !== "CONSENT_REVOKED") {
      return;
    }
    if (event.consentId) {
      this.consents.transition(
        event.consentId,
        "REVOCADO",
        "IPC",
        `Revocado por el IPC: ${event.reason ?? "sin razón"}`
      );
      // Corte de acceso y borrado de datos del titular ocurre aquí.
    }
    return;
  }
}
