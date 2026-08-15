import { Injectable, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { Agent as HttpsAgent } from "https";

/**
 * Gestor de transporte mTLS (TLS 1.3) para las conexiones salientes del PSIP
 * hacia los IPC. Usa el certificado X.509v3 del gateway y valida contra la CA.
 */
@Injectable()
export class SecurityService {
  private readonly logger = new Logger(SecurityService.name);

  private certsBase(): string {
    const env = process.env.CERTS_BASE;
    if (env) return env;
    const fromPkg = path.resolve(__dirname, "..", "..", "certs");
    if (fs.existsSync(fromPkg)) return fromPkg;
    return path.resolve(__dirname, "../../..", "certs");
  }

  /** Agente https con mTLS para hablar con un IPC del sandbox interno. */
  createMtlsAgent() {
    const base = this.certsBase();
    const cert = fs.readFileSync(
      path.join(base, "gateway", "gateway.crt")
    );
    const key = fs.readFileSync(path.join(base, "gateway", "gateway.key"));
    const ca = fs.readFileSync(path.join(base, "ca", "ca.crt"));

    return new HttpsAgent({
      cert,
      key,
      ca,
      // Verificamos el certificado del servidor contra la CA local.
      rejectUnauthorized: true,
      // Forzar TLS 1.3.
      minVersion: "TLSv1.3",
      maxVersion: "TLSv1.3",
    });
  }
}
