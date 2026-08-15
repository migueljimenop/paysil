import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import type {
  Account,
  AuthorizationDetails,
  PaymentStatusResponse,
} from "@paysil/shared";
import { PaymentsService } from "./payments.service";
import { AuthGuard } from "../auth/auth.guard";

/**
 * API del PSIP consumida por la app web/móvil.
 */
@Controller("api")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** Paso 1: crea el consentimiento y devuelve la URL de autorización (redirect). */
  @Post("payments/authorize")
  @UseGuards(AuthGuard)
  async authorize(
    @Body()
    body: {
      ipcId: string;
      details: AuthorizationDetails;
    }
  ) {
    return this.payments.createAuthorization(body.ipcId, {
      subject: "web-user",
      details: body.details,
    });
  }

  /** Paso 2: callback tras la autorización en el banco; redirige a la web. */
  @Get("auth/callback")
  callback(
    @Res() res: Response,
    @Query("code") code: string,
    @Query("consentId") consentId: string
  ) {
    const webUrl =
      process.env.WEB_REDIRECT_URL ?? "http://localhost:3000/pagos";
    const target = new URL(webUrl);
    if (code) target.searchParams.set("code", code);
    if (consentId) target.searchParams.set("consentId", consentId);
    return res.redirect(302, target.toString());
  }

  /** Ejecución directa de un pago (demo/tests), con idempotencia por header. */
  @Post("payments/execute")
  @UseGuards(AuthGuard)
  async execute(
    @Headers("Idempotency-Key") idempotencyKey: string,
    @Body()
    body: {
      ipcId: string;
      consentId: string;
      code: string;
      debtorAccount: Account;
      creditorAccount: Account;
      amount: { amount: string; currency: "CLP" };
      paymentType: AuthorizationDetails["paymentType"];
    }
  ) {
    return this.payments.executePayment(body.ipcId, body.code, {
      idempotencyKey: idempotencyKey ?? "manual",
      consentId: body.consentId,
      debtor: { name: "Juan Pérez", taxId: "11111111-1" },
      debtorAccount: body.debtorAccount,
      creditor: { name: "María Soto", taxId: "22222222-2" },
      creditorAccount: body.creditorAccount,
      amount: body.amount,
      paymentType: body.paymentType,
    });
  }

  /** Historial persistido de transferencias. */
  @Get("payments/history")
  @UseGuards(AuthGuard)
  history() {
    return this.payments.history();
  }

  /** Consulta de estado de un pago. */
  @Get("payments/:ipcId/:paymentId/status")
  @UseGuards(AuthGuard)
  status(
    @Param("ipcId") ipcId: string,
    @Param("paymentId") paymentId: string
  ): Promise<PaymentStatusResponse> {
    return this.payments.status(ipcId, paymentId);
  }
}
