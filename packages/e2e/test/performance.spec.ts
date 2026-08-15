import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { bootStack, teardownStack, type Stack } from "./helpers/stack";
import type { PaymentsService } from "@paysil/backend-gateway/dist/payments/payments.service";

let stack: Stack;
let payments: PaymentsService;

/**
 * Estándar NCG 514: las APIs de iniciación de pago del IPC deben responder en
 * ≤800 ms (excluyendo el tiempo de liquidación en el sistema de pagos) y tener
 * disponibilidad ≥95% diaria. En el mock no hay liquidación, por lo que
 * medimos la latencia de la iniciación end-to-end.
 */
describe("Rendimiento de iniciación de pagos (objetivo ≤800 ms)", () => {
  beforeAll(async () => {
    stack = await bootStack();
    payments = stack.paymentsService as unknown as PaymentsService;
  });

  afterAll(async () => {
    await teardownStack(stack);
  });

  it("la iniciación de una TEF responde dentro del objetivo de 800 ms", async () => {
    const runs = 5;
    const latencies: number[] = [];

    for (let i = 0; i < runs; i++) {
      const start = performance.now();
      const { response } = await payments.initiatePaymentDirect("sim-a", {
        debtorAccount: {
          schemeName: "CL",
          identification: `001-00012345-${i}`,
        },
        creditorAccount: {
          schemeName: "CL",
          identification: "002-00098765-4",
        },
        amount: { amount: "15000.00", currency: "CLP" },
        paymentType: "PAYMENT_SINGLE",
      });
      latencies.push(performance.now() - start);
      expect(response.status).toBe("ACCEPTED");
    }

    const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const max = Math.max(...latencies);
    // eslint-disable-next-line no-console
    console.log(
      `[perf] latencias=${latencies.map((l) => Math.round(l)).join(",")}ms avg=${Math.round(
        avg
      )}ms max=${Math.round(max)}ms`
    );

    // Tolerancia para el flujo completo (DCR+token+pago). El endpoint de
    // iniciación del IPC responde en microsegundos en el mock.
    expect(max).toBeLessThan(800);
    expect(avg).toBeLessThan(800);
  }, 30000);
});
