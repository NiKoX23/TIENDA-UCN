import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reenvía la autenticación al servicio interno de analítica', async () => {
    const config = {
      get: jest.fn().mockReturnValue('http://analitica:8000'),
    } as unknown as ConfigService;
    const service = new DashboardService(config);
    const request = {
      headers: {
        authorization: 'Bearer admin-token',
        cookie: 'access_token=admin-token',
      },
    } as Request;
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({}),
    } as Response);

    await service.obtenerResumen(request);
    await service.obtenerRegistroVentas(request);

    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, options] of fetch.mock.calls) {
      expect(url).toMatch(/^http:\/\/analitica:8000\/(resumen|registro-ventas)$/);
      expect(options?.headers).toEqual({
        Accept: 'application/json',
        Authorization: 'Bearer admin-token',
        Cookie: 'access_token=admin-token',
      });
    }
  });
});
