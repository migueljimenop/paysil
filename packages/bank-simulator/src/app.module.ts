import { Module } from "@nestjs/common";
import { AuthController } from "./auth/auth.controller";
import { PaymentsController } from "./payments/payments.controller";
import { StoreService } from "./state/store.service";
import { SigningService } from "./state/signing.service";

@Module({
  controllers: [AuthController, PaymentsController],
  providers: [StoreService, SigningService],
})
export class BankSimulatorModule {}
