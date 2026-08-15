import type { PaymentInitiationRequest } from "../types/payment";

/**
 * Traductor a ISO 20022: normaliza una solicitud de pago del front-end al
 * mensaje `pacs.008` (FIToFICustomerCreditTransferV*).
 *
 * En Fase 1 se produce una representación JSON del mensaje que mapea las
 * principales etiquetas ISO 20022. La versión exacta del esquema (XSD/JSON
 * schema) la impone cada IPC vía su contrato OpenAPI; esta capa mantiene la
 * estructura estable del lado del PSIP.
 */

export interface Iso20022Pacs008 {
  xmlns: string;
  GrpHdr: {
    MsgId: string;
    CreDtTm: string;
    NbOfTxs: string;
    InitgPty: { Nm: string; Id: { PrvtId: { Othr: { Id: string; SchmeNm: { Cd: string } } } } };
  };
  PmtInf: {
    PmtMtd: "TRF";
    PmtTpInf?: {
      SvcLvl?: { Cd: "SEPA" };
      LclInstrm?: { Cd: "TEF" };
      SeqTp?: "RCUR" | "OOFF";
    };
    ReqdExctnDt: string;
    Dbtr: { Nm: string };
    DbtrAcct: { Id: { Othr: { Id: string; SchmeNm: { Cd: string } } } };
    DbtrAgt?: { FinInstnId: { Othr: { Id: string } } };
    CdtTrfTxInf: Array<{
      PmtId: {
        EndToEndId: string;
        InstrId: string;
      };
      Amt: { InstdAmt: { Ccy: "CLP"; _value: string } };
      ChrgBr: "SLEV";
      Cdtr: { Nm: string };
      CdtrAcct: { Id: { Othr: { Id: string; SchmeNm: { Cd: string } } } };
      RmtInf?: { Ustrd: string };
    }>;
  };
}

function accountElement(scheme: string, id: string) {
  return { Id: { Othr: { Id: id, SchmeNm: { Cd: scheme } } } };
}

/**
 * Construye el mensaje pacs.008 a partir de la solicitud normalizada.
 * @param request instrucción de pago del front-end
 * @param isoMessageId identificador de mensaje único (idempotencia ISO)
 */
export function buildPacs008(
  request: PaymentInitiationRequest,
  isoMessageId: string
): Iso20022Pacs008 {
  const now = new Date();
  const seqTp = request.paymentType === "PAYMENT_RECURRENT" ? "RCUR" : "OOFF";
  return {
    xmlns: "urn:iso:std:iso:20022:tech:xsd:pacs.008.001.10",
    GrpHdr: {
      MsgId: isoMessageId,
      CreDtTm: now.toISOString(),
      NbOfTxs: "1",
      InitgPty: {
        Nm: request.debtor.name,
        Id: {
          PrvtId: {
            Othr: {
              Id: request.debtor.taxId ?? request.debtor.name,
              SchmeNm: { Cd: "TXID" },
            },
          },
        },
      },
    },
    PmtInf: {
      PmtMtd: "TRF",
      PmtTpInf: {
        SvcLvl: { Cd: "SEPA" },
        LclInstrm: { Cd: "TEF" },
        SeqTp: seqTp,
      },
      ReqdExctnDt: now.toISOString().slice(0, 10),
      Dbtr: { Nm: request.debtor.name },
      DbtrAcct: accountElement(
        request.debtorAccount.schemeName,
        request.debtorAccount.identification
      ),
      CdtTrfTxInf: [
        {
          PmtId: {
            EndToEndId: isoMessageId,
            InstrId: request.idempotencyKey,
          },
          Amt: {
            InstdAmt: {
              Ccy: request.amount.currency,
              _value: request.amount.amount,
            },
          },
          ChrgBr: "SLEV",
          Cdtr: { Nm: request.creditor.name },
          CdtrAcct: accountElement(
            request.creditorAccount.schemeName,
            request.creditorAccount.identification
          ),
          RmtInf: request.remittanceInformation
            ? { Ustrd: request.remittanceInformation }
            : undefined,
        },
      ],
    },
  };
}

/** Genera un identificador de mensaje ISO 20022 estable y único. */
export function buildIsoMessageId(idempotencyKey: string): string {
  // 16-35 caracteres alfanuméricos permitidos por el estándar.
  return `PSFA-${idempotencyKey.replace(/[^A-Za-z0-9]/g, "").slice(0, 28)}`;
}
