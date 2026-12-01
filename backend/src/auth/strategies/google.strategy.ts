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
    const emailVerificado = profile.emails?.find((item) => item.verified);
    const datos = (profile as Profile & {
      _json?: { verified_email?: boolean; email_verified?: boolean };
    })._json;
    const emailConfirmadoPorGoogle =
      datos?.verified_email === true || datos?.email_verified === true;
    const email =
      emailVerificado?.value ??
      (emailConfirmadoPorGoogle ? profile.emails?.[0]?.value : undefined);
    if (
      !email ||
      (!emailVerificado && !emailConfirmadoPorGoogle)
    ) {
      throw new UnauthorizedException(
        'Google no confirmó el correo electrónico del perfil',
      );
    }

    return {
      googleId: profile.id,
      nombre: profile.displayName,
      email,
      emailVerificado: true,
    };
  }
}
