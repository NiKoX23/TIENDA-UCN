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
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { JwtAuthGuard, OptionalJwtAuthGuard } from './guards/jwt-auth.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { AdminRolDto } from './dto/admin-rol.dto';
import { ListarUsuariosQueryDto } from './dto/listar-usuarios.dto';
import { AuthAttemptLimiter, getClientIp } from './auth-attempt-limiter';

type AuthRequest = Request & {
  user: {
    uid: number;
    email: string;
    esAdmin: boolean;
    esVendedor: boolean;
  };
};
type GoogleAuthRequest = Request & {
  user: {
    googleId: string;
    nombre: string;
    email: string;
    emailVerificado: boolean;
  };
};

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 24 * 60 * 60 * 1000,
};

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private config: ConfigService,
    private authAttemptLimiter: AuthAttemptLimiter,
  ) {}

  private cookieOptions() {
    return {
      ...COOKIE_OPTIONS,
      secure:
        this.config
          .get<string>('COOKIE_SECURE', 'false')
          .trim()
          .toLowerCase() === 'true',
    };
  }

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { access_token, usuario } = await this.authService.register(dto);
    res.cookie('access_token', access_token, this.cookieOptions());
    return { usuario };
  }

  @Post('login')
  async login(
    @Req() req: Request,
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = getClientIp(req);
    const email = dto.email.trim().toLowerCase();
    const retryAfter = this.authAttemptLimiter.getCredentialRetryAfter(
      ip,
      email,
    );
    if (retryAfter > 0) {
      res.setHeader('Retry-After', retryAfter);
      throw new HttpException(
        'Demasiados intentos. Inténtalo nuevamente en 15 minutos.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    let session: Awaited<ReturnType<AuthService['login']>>;
    try {
      session = await this.authService.login(dto);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        this.authAttemptLimiter.recordCredentialFailure(ip, email);
      }
      throw error;
    }

    this.authAttemptLimiter.clearCredentialFailures(ip, email);
    const { access_token, usuario } = session;
    res.cookie('access_token', access_token, this.cookieOptions());
    return { usuario };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('access_token', this.cookieOptions());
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
    res.cookie('access_token', access_token, this.cookieOptions());
    return { usuario };
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  iniciarGoogle() {}

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async callbackGoogle(@Req() req: GoogleAuthRequest, @Res() res: Response) {
    const { access_token } = await this.authService.loginConGoogle(req.user);
    const ip = getClientIp(req);
    this.authAttemptLimiter.clearGoogleAttempts(ip, 'start');
    this.authAttemptLimiter.clearGoogleAttempts(ip, 'callback');
    res.cookie('access_token', access_token, this.cookieOptions());
    res.redirect(this.config.getOrThrow<string>('FRONTEND_URL'));
  }

  @Get('admin/usuarios')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  listarUsuariosAdmin(@Query() query: ListarUsuariosQueryDto) {
    return this.authService.listarUsuarios(query);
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
      dto.role,
    );
  }

  @Delete('admin/usuarios/:uid')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  eliminarUsuarioAdmin(@Req() req: AuthRequest, @Param('uid') uid: string) {
    return this.authService.eliminarUsuarioAdmin(req.user.uid, Number(uid));
  }
}
