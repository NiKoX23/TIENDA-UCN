import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';

describe('AuthController cookies', () => {
  async function iniciarSesionConCookieSegura(secure: boolean) {
    const authService = {
      login: jest.fn().mockResolvedValue({
        access_token: 'test-token',
        usuario: {
          uid: 1,
          nombre: 'Usuario',
          email: 'usuario@example.com',
          esAdmin: false,
          esVendedor: false,
        },
      }),
    } as unknown as AuthService;
    const config = {
      get: jest.fn((_key: string, fallback: string) =>
        secure ? 'true' : fallback,
      ),
    } as unknown as ConfigService;
    const controller = new AuthController(authService, config);
    const cookie = jest.fn();
    const response = { cookie } as unknown as Response;

    await controller.login(
      { email: 'usuario@example.com', password: 'password' },
      response,
    );

    expect(cookie).toHaveBeenCalledWith(
      'access_token',
      'test-token',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        secure,
        path: '/',
      }),
    );
  }

  it('marca Secure cuando COOKIE_SECURE está activado', async () => {
    await iniciarSesionConCookieSegura(true);
  });

  it('permite cookies no Secure para el HTTP local de desarrollo', async () => {
    await iniciarSesionConCookieSegura(false);
  });
});
