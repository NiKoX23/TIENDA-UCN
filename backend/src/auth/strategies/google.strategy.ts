import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-google-oauth20';
import { GoogleOAuthStateStore } from '../google-oauth-state.store';
import { getRequiredConfigSecret } from '../../common/security/config-secrets';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: getRequiredConfigSecret(config, 'GOOGLE_CLIENT_SECRET'),
      callbackURL: config.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['email', 'profile'],
      store: new GoogleOAuthStateStore(config),
    });
  }

  validate(accessToken: string, refreshToken: string, profile: Profile) {
    const emailVerificado = profile.emails?.find((email) => email.verified);

    if (!emailVerificado) {
      throw new UnauthorizedException(
        'No se pudo obtener un correo verificado del perfil de Google',
      );
    }

    return {
      googleId: profile.id,
      nombre: profile.displayName,
      email: emailVerificado.value,
      emailVerificado: true,
    };
  }
}
