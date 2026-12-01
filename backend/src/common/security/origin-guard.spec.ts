import type { NextFunction, Request, Response } from 'express';
import { createCookieOriginGuard } from './origin-guard';

describe('createCookieOriginGuard', () => {
  const trustedOrigin = 'https://tienda.example.com';

  function invokeGuard(
    method: string,
    path: string,
    headers: Record<string, string> = {},
    cookies: Record<string, string> = {},
  ) {
    const next = jest.fn<NextFunction>();
    const status = jest.fn().mockReturnThis();
    const json = jest.fn();
    const response = { status, json } as unknown as Response;
    const request = {
      method,
      path,
      cookies,
      get: (name: string) => headers[name.toLowerCase()],
    } as unknown as Request;

    createCookieOriginGuard([trustedOrigin])(request, response, next);
    return { next, status, json };
  }

  it('permite una mutación con origen confiable y cookie de sesión', () => {
    const { next, status } = invokeGuard(
      'PATCH',
      '/auth/perfil',
      { origin: trustedOrigin },
      { access_token: 'token' },
    );

    expect(next).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
  });

  it('rechaza mutaciones con cookie desde un origen distinto', () => {
    const { next, status, json } = invokeGuard(
      'POST',
      '/reservas',
      { origin: 'https://attacker.example' },
      { access_token: 'token' },
    );

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      statusCode: 403,
      message: 'Origen no permitido',
    });
  });

  it('exige origen al iniciar sesión y permite clientes sin cookie en otras rutas', () => {
    expect(invokeGuard('POST', '/auth/login').status).toHaveBeenCalledWith(403);
    expect(invokeGuard('POST', '/api/auth/login').status).toHaveBeenCalledWith(
      403,
    );
    expect(invokeGuard('POST', '/reportes').next).toHaveBeenCalledTimes(1);
  });

  it('exige origen para mutaciones autenticadas aunque no se envíe Origin', () => {
    expect(
      invokeGuard('DELETE', '/reservas/1', {}, { access_token: 'token' })
        .status,
    ).toHaveBeenCalledWith(403);
  });

  it('no bloquea lecturas GET autenticadas por cookie', () => {
    const { next, status } = invokeGuard(
      'GET',
      '/auth/perfil',
      {},
      { access_token: 'token' },
    );

    expect(next).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
  });
});
