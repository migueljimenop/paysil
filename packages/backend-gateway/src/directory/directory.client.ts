import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import type {
  DirectorySnapshot,
  Participant,
  ResolvedParticipant,
} from "@paysil/shared";

/**
 * Cliente del Directorio de Participantes (DP): mantiene una copia local
 * sincronizada de los IPC habilitados, sus endpoints y certificados.
 * Fuente única de verdad sobre a qué instituciones conectar.
 */
@Injectable()
export class DirectoryClient implements OnApplicationBootstrap {
  private readonly logger = new Logger(DirectoryClient.name);
  private snapshot: DirectorySnapshot | null = null;
  private timer?: ReturnType<typeof setInterval>;

  private baseUrl(): string {
    return (
      process.env.DIRECTORY_BASE_URL ?? "http://localhost:4200"
    );
  }

  async onApplicationBootstrap() {
    await this.sync();
    const interval = Number(process.env.DIRECTORY_SYNC_INTERVAL_MS) || 300_000;
    this.timer = setInterval(() => void this.sync(), interval);
  }

  async sync(): Promise<DirectorySnapshot> {
    try {
      const res = await fetch(`${this.baseUrl()}/participants`);
      if (!res.ok) throw new Error(`DP respondió ${res.status}`);
      this.snapshot = (await res.json()) as DirectorySnapshot;
      this.logger.log(
        `Directorio sincronizado: ${this.snapshot.participants.length} participantes (v${this.snapshot.version})`
      );
    } catch (err) {
      this.logger.error(`Fallo al sincronizar Directorio: ${err}`);
    }
    return this.snapshot ?? { version: 0, generatedAt: "", participants: [] };
  }

  getSnapshot(): DirectorySnapshot | null {
    return this.snapshot;
  }

  /** Resuelve la info de conexión (endpoints + certs) de un IPC. */
  resolveParticipant(id: string): ResolvedParticipant | null {
    const p = this.snapshot?.participants.find((x) => x.participantId === id);
    if (!p) return null;
    const { participantId, name, endpoints, certificates } = p;
    return { participantId, name, endpoints, certificates };
  }

  /** Busca el endpoint de una operación concreta del IPC. */
  endpointOf(p: ResolvedParticipant, operation: string): string | undefined {
    return p.endpoints.find((e) => e.operation === operation)?.url;
  }

  listIpc(): Participant[] {
    return (
      this.snapshot?.participants.filter((p) => p.roles.includes("IPC")) ?? []
    );
  }
}
