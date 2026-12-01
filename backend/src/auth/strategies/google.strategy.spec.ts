import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Profile } from 'passport-google-oauth20';
import { GoogleStrategy } from './google.strategy';

describe('GoogleStrategy', () => {
  const crearEstrategia = () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'GOOGLE_CLIENT_SECRET'
          ? 'config-GOOGLE_CLIENT_SECRET'
          : undefined,
      ),
      getOrThrow: jest.fn((key: string) => `config-${key}`),
    };
    return new GoogleStrategy(config as unknown as ConfigService);
  };

  it('rechaza perfiles que no incluyen un correo verificado', () => {
    const strategy = crearEstrategia();
    const profile = {
      id: 'google-15',
      displayName: 'Usuario',
      emails: [{ value: 'usuario@example.com', verified: false }],
    } as Profile;

    expect(() => strategy.validate('access-token', '', profile)).toThrow(
      UnauthorizedException,
    );
  });

  it('retorna el correo verificado del perfil', () => {
    const strategy = crearEstrategia();
    const profile = {
      id: 'google-15',
      displayName: 'Usuario',
      emails: [
        { value: 'no-verificado@example.com', verified: false },
        { value: 'verificado@example.com', verified: true },
      ],
    } as Profile;

    expect(strategy.validate('access-token', '', profile)).toMatchObject({
      googleId: 'google-15',
      email: 'verificado@example.com',
      emailVerificado: true,
    });
  });
});
