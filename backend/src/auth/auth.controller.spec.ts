import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import {
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { AuthAttemptLimiter } from './auth-attempt-limiter';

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
    const controller = new AuthController(
      authService,
      config,
      new AuthAttemptLimiter(),
    );
    const cookie = jest.fn();
    const response = { cookie } as unknown as Response;
    const request = {
      ip: '127.0.0.1',
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
    } as Request;

    await controller.login(
      request,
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

  it('limpia la cookie con Secure cuando se cierra sesión en producción', () => {
    const config = {
      get: jest.fn(() => 'true'),
    } as unknown as ConfigService;
    const controller = new AuthController(
      {} as AuthService,
      config,
      new AuthAttemptLimiter(),
    );
    const clearCookie = jest.fn();
    const response = { clearCookie } as unknown as Response;

    controller.logout(response);

    expect(clearCookie).toHaveBeenCalledWith(
      'access_token',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
      }),
    );
  });

  it('bloquea después de cinco credenciales incorrectas durante 15 minutos', async () => {
    const authService = {
      login: jest
        .fn()
        .mockRejectedValue(
          new UnauthorizedException('Credenciales incorrectas'),
        ),
    } as unknown as AuthService;
    const config = {
      get: jest.fn((_key: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const controller = new AuthController(
      authService,
      config,
      new AuthAttemptLimiter(),
    );
    const request = {
      ip: '127.0.0.1',
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
    } as Request;
    const setHeader = jest.fn();
    const response = { setHeader } as unknown as Response;
    const dto = { email: 'usuario@example.com', password: 'incorrecta' };

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(controller.login(request, dto, response)).rejects.toThrow(
        UnauthorizedException,
      );
    }
    const error = await controller
      .login(request, dto, response)
      .catch((reason: unknown) => reason);

    expect(authService.login).toHaveBeenCalledTimes(5);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(Number));
  });
});
