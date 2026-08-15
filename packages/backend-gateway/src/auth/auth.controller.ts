import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";

/**
 * Endpoints de autenticación de la app web en el PSIP.
 */
@Controller("api/auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  async login(
    @Body() body: { username?: string; password?: string },
    @Res() res: Response
  ) {
    const token = await this.auth.login(body.username ?? "", body.password ?? "");
    res.cookie(this.auth.getCookieName(), token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 8 * 60 * 60 * 1000,
      path: "/",
    });
    return res.json({ ok: true });
  }

  @Post("logout")
  logout(@Res() res: Response) {
    res.clearCookie(this.auth.getCookieName(), { path: "/" });
    return res.json({ ok: true });
  }

  @Get("me")
  async me(@Req() req: Request) {
    const cookie = (req.cookies as Record<string, string> | undefined)?.[
      this.auth.getCookieName()
    ];
    if (!cookie) throw new UnauthorizedException("No autenticado");
    return this.auth.verify(cookie);
  }
}
