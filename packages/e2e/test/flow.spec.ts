import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { bootStack, teardownStack, type Stack } from "./helpers/stack";
import type { PaymentsService } from "@paysil/backend-gateway/dist/payments/payments.service";

let stack: Stack;
let payments: PaymentsService;

const sample = {
  ipcId: "sim-a",
  debtorAccount: { schemeName: "CL" as const, identification: "001-00012345-6" },
  creditorAccount: { schemeName: "CL" as const, identification: "002-00098765-4" },
  amount: { amount: "15000.00", currency: "CLP" as const },
};

describe("Portal SFA - flujo de consentimiento + iniciación de pagos (sandbox interno)", () => {
  beforeAll(async () => {
    stack = await bootStack();
    payments = stack.paymentsService as unknown as PaymentsService;
  });

  afterAll(async () => {
    await teardownStack(stack);
  });

  it("ejecuta una TEF single end-to-end y devuelve paymentId", async () => {
    const { consentId, response } = await payments.initiatePaymentDirect(
      sample.ipcId,
      {
        debtorAccount: sample.debtorAccount,
        creditorAccount: sample.creditorAccount,
        amount: sample.amount,
        paymentType: "PAYMENT_SINGLE",
      }
    );
    expect(consentId).toBeTruthy();
    expect(response.paymentId).toBeTruthy();
    expect(response.status).toBe("ACCEPTED");
    expect(response.iso20022MessageId).toMatch(/^PSFA-/);
  });

  it("crea un consentimiento y lo marca como autorizado en el panel", async () => {
    const consents = payments["consents"].list();
    expect(consents.length).toBeGreaterThan(0);
    const latest = consents[0];
    expect(latest.status).toBe("AUTORIZADO");
    expect(latest.audit.length).toBeGreaterThanOrEqual(2);
  });

  it("revoca un consentimiento desde el PSIP y corta el acceso", async () => {
    const consents = payments["consents"].list();
    const latest = consents[0];
    const updated = payments["consents"].transition(
      latest.id,
      "REVOCADO",
      "USER",
      "Revocación de prueba"
    );
    expect(updated?.status).toBe("REVOCADO");
  });

  it("resuelve los IPC habilitados desde el Directorio de Participantes", async () => {
    const snapshot = payments["directory"].getSnapshot();
    expect(snapshot).not.toBeNull();
    expect(snapshot!.participants.length).toBeGreaterThanOrEqual(3);
    const ipcs = payments["directory"].listIpc();
    expect(ipcs.map((i) => i.participantId)).toEqual([
      "sim-a",
      "sim-b",
      "sim-c",
    ]);
  });

  it("genera un mensaje ISO 20022 pacs.008 válido para la TEF", async () => {
    const { buildPacs008, buildIsoMessageId } = await import(
      "@paysil/shared/dist/iso20022/payment-to-iso20022"
    );
    const msg = buildPacs008(
      {
        idempotencyKey: "abc-123",
        consentId: "c1",
        debtor: { name: "Juan", taxId: "1-1" },
        debtorAccount: sample.debtorAccount,
        creditor: { name: "María", taxId: "2-2" },
        creditorAccount: sample.creditorAccount,
        amount: sample.amount,
        paymentType: "PAYMENT_SINGLE",
      },
      buildIsoMessageId("abc-123")
    );
    expect(msg.PmtInf.PmtTpInf?.LclInstrm?.Cd).toBe("TEF");
    expect(msg.PmtInf.CdtTrfTxInf[0].Amt.InstdAmt._value).toBe("15000.00");
  });
});
