import { NestFactory } from "@nestjs/core";
import { DirectoryModule } from "./directory.module";

async function bootstrap() {
  const app = await NestFactory.create(DirectoryModule);
  app.enableCors();
  const port = Number(process.env.PORT) || 4200;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`[directory-server] Directorio de Participantes en http://localhost:${port}`);
}
void bootstrap();
