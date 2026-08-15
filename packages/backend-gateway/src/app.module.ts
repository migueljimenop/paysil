import { Module } from "@nestjs/common";
import { DirectoryClient } from "./directory/directory.client";
import { ConsentsController } from "./consents/consents.controller";
import { ConsentsService } from "./consents/consents.service";
import { PaymentsController } from "./payments/payments.controller";
import { PaymentsService } from "./payments/payments.service";
import { WebhooksController } from "./webhooks/webhooks.controller";
import { SecurityService } from "./security/security.service";

@Module({
  controllers: [ConsentsController, PaymentsController, WebhooksController],
  providers: [
    DirectoryClient,
    ConsentsService,
    PaymentsService,
    SecurityService,
  ],
})
export class BackendModule {}
