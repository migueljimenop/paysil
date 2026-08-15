import { Controller, Get, Param, NotFoundException } from "@nestjs/common";
import type { DirectorySnapshot } from "@paysil/shared";
import { DirectoryService } from "./directory.service";

@Controller()
export class DirectoryController {
  constructor(private readonly directory: DirectoryService) {}

  @Get("/health")
  health() {
    return { status: "ok" };
  }

  /** Lista completa del Directorio de Participantes. */
  @Get("/participants")
  getParticipants(): DirectorySnapshot {
    return this.directory.getSnapshot();
  }

  /** Consulta de un participante concreto por su participantId. */
  @Get("/participants/:id")
  getParticipant(@Param("id") id: string) {
    const p = this.directory.getParticipant(id);
    if (!p) {
      throw new NotFoundException(`Participante ${id} no encontrado`);
    }
    return p;
  }
}
