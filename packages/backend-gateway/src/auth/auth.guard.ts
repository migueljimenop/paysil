import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth.service";

/**
 * Protege rutas del PSIP que requieren sesión del usuario final.
 * Lee el cookie de sesión y verifica el JWT.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const cookie = (req.cookies as Record<string, string> | undefined)?.[
      this.auth.getCookieName()
    ];
    if (!cookie) throw new UnauthorizedException("No autenticado");
    await this.auth.verify(cookie);
    return true;
  }
}
