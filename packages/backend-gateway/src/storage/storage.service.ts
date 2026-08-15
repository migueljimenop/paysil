import { Injectable, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import type { Consent } from "@paysil/shared";

/** Pago persistido en el historial del PSIP. */
export interface StoredPayment {
  id: string;
  ipcId: string;
  consentId: string;
  paymentId: string;
  status: string;
  amount: string;
  currency: string;
  paymentType: string;
  createdAt: string;
  updatedAt: string;
}

interface PersistedState {
  version: number;
  consents: Consent[];
  payments: StoredPayment[];
}

/**
 * Capa de persistencia del PSIP.
 *
 * Usa un archivo JSON (`DATA_FILE`) para mantener el historial de pagos y los
 * consentimientos entre reinicios, de forma segura y sin dependencias nativas.
 * Si no se define `DATA_FILE`, opera en memoria (útil para pruebas).
 *
 * En producción puede sustituirse por una base de datos real manteniendo la
 * misma interfaz.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly state: PersistedState = {
    version: 1,
    consents: [],
    payments: [],
  };
  private readonly filePath: string | undefined;

  constructor() {
    const file = process.env.DATA_FILE;
    if (file) {
      this.filePath = file;
      this.load();
    }
  }

  private load() {
    if (!this.filePath) return;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, "utf8");
        const parsed = JSON.parse(raw) as PersistedState;
        this.state.consents = parsed.consents ?? [];
        this.state.payments = parsed.payments ?? [];
        this.logger.log(
          `Persistencia cargada: ${this.state.consents.length} consentimientos, ${this.state.payments.length} pagos`
        );
      }
    } catch (err) {
      this.logger.warn(`No se pudo cargar la persistencia: ${err}`);
    }
  }

  private save() {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      this.logger.error(`No se pudo persistir: ${err}`);
    }
  }

  // --------------------------------------------------------------- Consents
  listConsents(): Consent[] {
    return [...this.state.consents];
  }

  getConsent(id: string): Consent | undefined {
    return this.state.consents.find((c) => c.id === id);
  }

  upsertConsent(consent: Consent): void {
    const idx = this.state.consents.findIndex((c) => c.id === consent.id);
    if (idx >= 0) this.state.consents[idx] = consent;
    else this.state.consents.push(consent);
    this.save();
  }

  // ---------------------------------------------------------------- Pagos
  listPayments(): StoredPayment[] {
    return [...this.state.payments].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  getPayment(id: string): StoredPayment | undefined {
    return this.state.payments.find((p) => p.id === id);
  }

  /** Registra o actualiza un pago en el historial. */
  upsertPayment(payment: StoredPayment): void {
    const idx = this.state.payments.findIndex((p) => p.id === payment.id);
    if (idx >= 0) this.state.payments[idx] = payment;
    else this.state.payments.push(payment);
    this.save();
  }
}
