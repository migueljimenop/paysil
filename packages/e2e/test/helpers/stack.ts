import * as fs from "fs";
import * as path from "path";
import { NestFactory } from "@nestjs/core";
import type { INestApplication } from "@nestjs/common";

// Ruta raíz del monorepo (certs de desarrollo).
export const REPO_ROOT = path.resolve(__dirname, "../../../../");
export const CERTS_DIR = path.join(REPO_ROOT, "certs");

export interface Stack {
  gateway: INestApplication;
  directory: INestApplication;
  simulator: INestApplication;
  paymentsService: unknown;
  simulatorStore: unknown;
}

/**
 * Arranca el stack completo del sandbox interno en un solo proceso:
 * - Directorio de Participantes (HTTP, puerto 4200)
 * - IPC simulado (HTTPS + mTLS/TLS1.3, puerto 4300)
 * - Gateway PSIP (HTTP, puerto 4100) apuntando al Directorio y al IPC
 */
export async function bootStack(): Promise<Stack> {
  process.env.CERTS_BASE = CERTS_DIR;
  process.env.DIRECTORY_BASE_URL = "http://localhost:4200";
  process.env.DIRECTORY_SYNC_INTERVAL_MS = "60000";
  process.env.PORT = "4100";

  const { DirectoryModule } = await import(
    "@paysil/directory-server/dist/directory.module"
  );
  const { BankSimulatorModule } = await import(
    "@paysil/bank-simulator/dist/app.module"
  );
  const { BackendModule } = await import(
    "@paysil/backend-gateway/dist/app.module"
  );

  // 1. Directorio de Participantes
  const directory = await NestFactory.create(DirectoryModule);
  directory.enableCors();
  await directory.listen(4200);

  // 2. IPC simulado (HTTPS + mTLS)
  const simId = "sim-a";
  process.env.SIM_ID = simId;
  const simulator = await NestFactory.create(BankSimulatorModule, {
    httpsOptions: {
      key: fs.readFileSync(path.join(CERTS_DIR, simId, `${simId}.key`)),
      cert: fs.readFileSync(path.join(CERTS_DIR, simId, `${simId}.crt`)),
      ca: fs.readFileSync(path.join(CERTS_DIR, "ca", "ca.crt")),
      minVersion: "TLSv1.3",
    },
  });
  simulator.enableCors();
  const simServer = simulator.getHttpServer() as {
    requestCert: boolean;
    rejectUnauthorized: boolean;
  };
  simServer.requestCert = true;
  simServer.rejectUnauthorized = true;
  await simulator.listen(4300);

  // 3. Gateway PSIP
  const gateway = await NestFactory.create(BackendModule);
  gateway.enableCors();
  await gateway.init();
  await gateway.listen(4100);

  const paymentsService = getByClassName(gateway, "PaymentsService");
  const simulatorStore = getByClassName(simulator, "StoreService");

  return { gateway, directory, simulator, paymentsService, simulatorStore };
}

/**
 * Resuelve un proveedor por el nombre de su clase desde el container de Nest.
 * Evita el problema de identidad de clase entre el loader ESM de vitest y el
 * require CJS interno de los paquetes compilados.
 */
export function getByClassName(
  app: INestApplication,
  name: string
): unknown {
  const modules = (app as unknown as {
    container: { getModules(): Map<string, unknown> };
  }).container.getModules();
  for (const mod of modules.values()) {
    const providers = (mod as {
      _providers: Map<unknown, { instance?: unknown }>;
    })._providers;
    for (const [token, wrapper] of providers) {
      if (typeof token === "function" && token.name === name) {
        return wrapper.instance;
      }
    }
  }
  return undefined;
}

export async function teardownStack(stack: Stack) {
  await stack.gateway.close();
  await stack.simulator.close();
  await stack.directory.close();
}
