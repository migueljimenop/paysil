import { Injectable, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import type { DirectorySnapshot, Participant } from "@paysil/shared";

/**
 * Mock del Directorio de Participantes.
 * En producción, el contenido lo administra la CMF; aquí lo generamos a partir
 * de los certificados de desarrollo locales (carpeta certs/, ignorada por git).
 */
@Injectable()
export class DirectoryService {
  private readonly logger = new Logger(DirectoryService.name);
  private readonly snapshotVersion = 1;

  private certsDir = (() => {
    // Al ejecutarse desde packages/directory-server o desde la raíz.
    const root =
      process.env.CERTS_DIR ??
      path.resolve(__dirname, "../../..", "certs");
    return root;
  })();

  private readCert(name: string): { pem: string; thumbprint: string } | null {
    const p = path.join(this.certsDir, name, `${name}.crt`);
    if (!fs.existsSync(p)) {
      return null;
    }
    const pem = fs.readFileSync(p, "utf8");
    // fingerprint aproximado del contenido (en prod: sha256 del DER).
    const { createHash } = require("crypto");
    const thumbprint = createHash("sha256")
      .update(pem.replace(/-+[A-Z ]+-+/g, ""))
      .digest("hex")
      .toUpperCase();
    return { pem, thumbprint };
  }

  getSnapshot(): DirectorySnapshot {
    const participants: Participant[] = [];

    for (const id of ["sim-a", "sim-b", "sim-c"]) {
      const cert = this.readCert(id);
      const name = `Banco Simulado ${id.slice(-1).toUpperCase()}`;
      const port = id === "sim-a" ? 4300 : id === "sim-b" ? 4400 : 4500;
      const base = `https://localhost:${port}`;
      const certs = cert
        ? [
            {
              pem: cert.pem,
              thumbprint: cert.thumbprint,
              expiresAt: new Date(Date.now() + 365 * 86400_000).toISOString(),
              usage: "BOTH" as const,
            },
          ]
        : [];
      participants.push({
        participantId: id,
        name,
        roles: ["IPC"],
        status: "ACTIVE",
        endpoints: [
          { operation: "DCR", url: `${base}/register` },
          { operation: "AUTHORIZE", url: `${base}/authorize` },
          { operation: "TOKEN", url: `${base}/oauth/token` },
          { operation: "PAYMENT_INITIATION", url: `${base}/payments` },
          { operation: "PAYMENT_STATUS", url: `${base}/payments/{paymentId}` },
          { operation: "WEBHOOK_RECEIVE", url: `${base}/webhooks/consent-revoked` },
        ],
        certificates: certs,
        standards: {
          openapi: "3.1.0",
          fapiProfile: "FAPI 2.0",
          mTlsVersion: "TLS 1.3",
          available: true,
        },
      });
    }

    return {
      version: this.snapshotVersion,
      generatedAt: new Date().toISOString(),
      participants,
    };
  }

  getParticipant(id: string): Participant | null {
    const snap = this.getSnapshot();
    return snap.participants.find((p) => p.participantId === id) ?? null;
  }

  refresh() {
    this.logger.log("Directorio de Participantes regenerado");
  }
}
