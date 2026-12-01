import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthAttemptLimiter, getClientIp } from '../auth-attempt-limiter';
import { getOptionalConfigSecret } from '../../common/security/config-secrets';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  constructor(
    private config: ConfigService,
    private authAttemptLimiter: AuthAttemptLimiter,
  ) {
    super();
  }

  getAuthenticateOptions() {
    return { session: false };
  }

  canActivate(context: ExecutionContext) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = getOptionalConfigSecret(
      this.config,
      'GOOGLE_CLIENT_SECRET',
    );

    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException('Google OAuth no está configurado');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const flow = request.path.endsWith('/callback') ? 'callback' : 'start';
    const retryAfter = this.authAttemptLimiter.consumeGoogleAttempt(
      getClientIp(request),
      flow,
    );
    if (retryAfter > 0) {
      response.setHeader('Retry-After', retryAfter);
      throw new HttpException(
        'Demasiados intentos con Google. Inténtalo nuevamente en 15 minutos.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return super.canActivate(context);
  }
}
