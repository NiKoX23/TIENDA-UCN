import {
  Controller,
  Post,
  Get,
  Put,
  Patch,
  Param,
  Body,
  Delete,
  UseGuards,
  Req,
  Res,
  Query,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import {
  JwtAuthGuard,
  OptionalJwtAuthGuard,
} from './guards/jwt-auth.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { AdminRolDto } from './dto/admin-rol.dto';
import { PrecargarUsuarioDto } from './dto/precargar-usuario.dto';

type AuthRequest = Request & {
  user: { uid: number; email: string; esAdmin: boolean };
};
type GoogleAuthRequest = Request & {
  user: { googleId: string; nombre: string; email: string };
};

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
};

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private config: ConfigService,
  ) {}

  private get cookieSecurityOptions() {
    const secure =
      this.config.get<string>('NODE_ENV') === 'production' ||
      this.config.get<string>('COOKIE_SECURE') === 'true';

    const frontendUrl = this.config.get<string>('FRONTEND_URL');
    const path = frontendUrl && URL.canParse(frontendUrl)
      ? `${new URL(frontendUrl).pathname.replace(/\/$/, '')}/`
      : '/';

    return { ...COOKIE_OPTIONS, secure, path };
  }

  private get cookieOptions() {
    return { ...this.cookieSecurityOptions, maxAge: 24 * 60 * 60 * 1000 };
  }

  private get clearCookieOptions() {
    return this.cookieSecurityOptions;
  }

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { access_token, usuario } = await this.authService.register(dto);
    res.cookie('access_token', access_token, this.cookieOptions);
    return { usuario };
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { access_token, usuario } = await this.authService.login(dto);
    res.cookie('access_token', access_token, this.cookieOptions);
    return { usuario };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('access_token', this.clearCookieOptions);
    return { mensaje: 'Sesión cerrada' };
  }

  @Get('perfil')
  @UseGuards(OptionalJwtAuthGuard)
  perfil(@Req() req: Request & { user?: AuthRequest['user'] | null }) {
    return req.user ?? null;
  }

  @Put('perfil')
  @UseGuards(JwtAuthGuard)
  async actualizarPerfil(
    @Req() req: AuthRequest,
    @Body() dto: UpdateProfileDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { access_token, usuario } = await this.authService.updateProfile(
      req.user.uid,
      dto,
    );
    res.cookie('access_token', access_token, this.cookieOptions);
    return { usuario };
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  iniciarGoogle() {}

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async callbackGoogle(@Req() req: GoogleAuthRequest, @Res() res: Response) {
    const { access_token } = await this.authService.loginConGoogle(req.user);
    res.cookie('access_token', access_token, this.cookieOptions);
    const frontendUrl = this.config.get('FRONTEND_URL');
    res.redirect(frontendUrl);
  }

  @Get('admin/usuarios')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  listarUsuariosAdmin() {
    return this.authService.listarUsuarios();
  }

  @Get('admin/usuarios/paginado')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  listarUsuariosAdminPaginado(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.authService.listarUsuariosPaginado(page, limit);
  }

  @Post('admin/usuarios/precarga')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  precargarUsuario(@Req() req: AuthRequest, @Body() dto: PrecargarUsuarioDto) {
    return this.authService.precargarUsuario(req.user.uid, dto.email, dto.esAdmin);
  }

  @Patch('admin/usuarios/:uid/rol')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  cambiarRolAdmin(
    @Req() req: AuthRequest,
    @Param('uid') uid: string,
    @Body() dto: AdminRolDto,
  ) {
    return this.authService.cambiarRolAdmin(
      req.user.uid,
      Number(uid),
      dto.esAdmin,
    );
  }

  @Delete('admin/usuarios/:uid')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  eliminarUsuarioAdmin(@Req() req: AuthRequest, @Param('uid') uid: string) {
    return this.authService.eliminarUsuarioAdmin(req.user.uid, Number(uid));
  }
}
