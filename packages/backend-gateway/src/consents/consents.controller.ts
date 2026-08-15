import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
} from "@nestjs/common";
import type { AuthorizationDetails } from "@paysil/shared";
import { ConsentsService } from "./consents.service";
import { AuthGuard } from "../auth/auth.guard";

/**
 * Panel de control de consentimientos del PSIP. Expone los estados
 * (Pendiente/Rechazado/Autorizado/Revocado/Expirado) al front-end.
 */
@Controller("api/consents")
@UseGuards(AuthGuard)
export class ConsentsController {
  constructor(private readonly consents: ConsentsService) {}

  @Get()
  list() {
    return this.consents.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.consents.get(id);
  }

  /**
   * Revocación desde el PSIP (dos vías): corta acceso y borra datos del
   * titular. En la NCG 514 se propaga además por webhook al IPC.
   */
  @Post(":id/revoke")
  revoke(@Param("id") id: string) {
    const consent = this.consents.transition(
      id,
      "REVOCADO",
      "USER",
      "Revocación solicitada por el titular desde el panel"
    );
    return consent ?? { error: "Consentimiento no encontrado" };
  }

  /** Creación manual de un consentimiento (para demos de la UI). */
  @Post()
  create(@Body() body: { ipcId: string; details: Record<string, unknown> }) {
    return this.consents.create({
      clientId: "demo-client",
      ipcId: body.ipcId,
      details: body.details as unknown as AuthorizationDetails,
    });
  }
}
