import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { bootStack, teardownStack, type Stack } from "./helpers/stack";
import type { PaymentsService } from "@paysil/backend-gateway/dist/payments/payments.service";

let stack: Stack;
let payments: PaymentsService;

describe("Portal SFA - pagos recurrentes e historial persistido", () => {
  beforeAll(async () => {
    stack = await bootStack();
    payments = stack.paymentsService as unknown as PaymentsService;
  });

  afterAll(async () => {
    await teardownStack(stack);
  });

  it("inicia una TEF recurrente y la registra con su tipo", async () => {
    const { response } = await payments.initiatePaymentDirect("sim-a", {
      debtorAccount: { schemeName: "CL", identification: "001-00012345-7" },
      creditorAccount: { schemeName: "CL", identification: "002-00098765-4" },
      amount: { amount: "45000.00", currency: "CLP" },
      paymentType: "PAYMENT_RECURRENT",
      idempotencyKey: `recurrent-${Date.now()}`,
    });
    expect(response.status).toBe("ACCEPTED");
    expect(response.paymentId).toBeTruthy();
  });

  it("persiste el pago en el historial del PSIP", async () => {
    const history = payments.history();
    expect(history.length).toBeGreaterThanOrEqual(1);
    const latest = history[0];
    expect(latest.paymentId).toBeTruthy();
    expect(latest.currency).toBe("CLP");
    expect(latest.amount).toBeTruthy();
    expect(latest.createdAt).toBeTruthy();
  });

  it("un pago recurrente queda en el historial con paymentType RECURRENT", async () => {
    const history = payments.history();
    const recurrent = history.filter((p) => p.paymentType === "PAYMENT_RECURRENT");
    expect(recurrent.length).toBeGreaterThanOrEqual(1);
  });

  it("los consentimientos creados son persistidos y accesibles", async () => {
    const consents = payments["consents"].list();
    expect(consents.length).toBeGreaterThanOrEqual(1);
    expect(consents[0].audit.length).toBeGreaterThanOrEqual(1);
  });
});
