import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { bootStack, teardownStack, type Stack } from "./helpers/stack";
import type { PaymentsService } from "@paysil/backend-gateway/dist/payments/payments.service";

let stack: Stack;
let payments: PaymentsService;

/**
 * Idempotencia obligatoria en la iniciación de pago (NCG 514): ante un
 * reintento con la misma clave, el IPC debe devolver el mismo pago y NO
 * duplicar la transferencia.
 */
describe("Idempotencia de iniciación de pagos", () => {
  beforeAll(async () => {
    stack = await bootStack();
    payments = stack.paymentsService as unknown as PaymentsService;
  });

  afterAll(async () => {
    await teardownStack(stack);
  });

  it("un reintento con la misma Idempotency-Key devuelve el mismo paymentId", async () => {
    const idempotencyKey = `perf-idem-${Date.now()}`;

    const first = await payments.initiatePaymentDirect("sim-a", {
      debtorAccount: { schemeName: "CL", identification: "001-00012345-9" },
      creditorAccount: { schemeName: "CL", identification: "002-00098765-4" },
      amount: { amount: "5000.00", currency: "CLP" },
      paymentType: "PAYMENT_SINGLE",
      idempotencyKey,
    });

    const retry = await payments.initiatePaymentDirect("sim-a", {
      debtorAccount: { schemeName: "CL", identification: "001-00012345-9" },
      creditorAccount: { schemeName: "CL", identification: "002-00098765-4" },
      amount: { amount: "5000.00", currency: "CLP" },
      paymentType: "PAYMENT_SINGLE",
      idempotencyKey,
    });

    expect(retry.response.paymentId).toBe(first.response.paymentId);

    // Verificamos en el IPC simulado que solo existe UN pago con esa clave.
    const store = stack.simulatorStore as {
      payments: { idempotencyKey: string }[];
    };
    const matches = store.payments.filter((p) =>
      p.idempotencyKey.startsWith("perf-idem-")
    );
    expect(
      matches.filter((p) => p.idempotencyKey === idempotencyKey).length
    ).toBe(1);
  });
});
