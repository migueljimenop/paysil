import { NestFactory } from "@nestjs/core";
import * as fs from "fs";
import * as path from "path";
import * as https from "https";
import { BankSimulatorModule } from "./app.module";

/**
 * Arranca el IPC simulado en HTTPS con mTLS (TLS 1.3) y verificación de
 * certificado de cliente, replicando el transporte exigido por la NCG 514.
 */
function resolveBase(): string {
  const base = process.env.CERTS_BASE;
  if (base) return base;
  // Cuando se ejecuta desde packages/bank-simulator
  const fromPkg = path.resolve(__dirname, "..", "certs");
  if (fs.existsSync(fromPkg)) return fromPkg;
  return path.resolve(__dirname, "../../..", "certs");
}

async function bootstrap() {
  const id = process.env.SIM_ID ?? "sim-a";
  const port = Number(process.env.PORT) || 4300;
  const certsBase = resolveBase();

  const httpsOptions: https.ServerOptions = {
    key: fs.readFileSync(path.join(certsBase, id, `${id}.key`)),
    cert: fs.readFileSync(path.join(certsBase, id, `${id}.crt`)),
    ca: fs.readFileSync(path.join(certsBase, "ca", "ca.crt")),
    minVersion: "TLSv1.3",
  };

  const app = await NestFactory.create(
    BankSimulatorModule,
    {
      httpsOptions: {
        key: httpsOptions.key,
        cert: httpsOptions.cert,
        ca: httpsOptions.ca,
        minVersion: "TLSv1.3",
      } as https.ServerOptions,
    } as any
  );

  const server = app.getHttpServer() as unknown as {
    requestCert: boolean;
    rejectUnauthorized: boolean;
  };
  server.requestCert = true;
  server.rejectUnauthorized = true;
  app.enableCors();

  await app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`[${id}] IPC simulado (mTLS/TLS1.3) en https://localhost:${port}`);
  });
}
void bootstrap();
