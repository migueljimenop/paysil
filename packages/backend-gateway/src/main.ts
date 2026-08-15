import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import { BackendModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(BackendModule);
  app.use(cookieParser());
  app.enableCors({ origin: true, credentials: true });
  const port = Number(process.env.PORT) || 4100;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`[gateway] PSIP Portal SFA en http://localhost:${port}`);
}
void bootstrap();
