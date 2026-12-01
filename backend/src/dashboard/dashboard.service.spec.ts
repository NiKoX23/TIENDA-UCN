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
    const resumenAnalitica = {
      general: {
        totalProductos: 0,
        totalUnidadesIniciales: 0,
        stockActualTotal: 0,
        unidadesVendidas: 0,
        porcentajeVendido: 0,
      },
      ventas: {
        totalVentas: 0,
        ventasNormales: 0,
        ventasTac: 0,
        ingresoNormal: 0,
        ingresoTac: 0,
        ingresoTotal: 0,
        gananciaTotal: 0,
      },
      controlTac: {
        totalDocumentos: 0,
        aprobados: 0,
        pendientes: 0,
        montoTotal: 0,
      },
      resumenPorProducto: [],
      alertasStockBajo: [],
    };
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => resumenAnalitica,
    } as Response);

    const resumen = await service.obtenerResumen(request);
    await service.obtenerRegistroVentas(request);

    expect(resumen).toMatchObject({
      resumenPorProducto: [],
      alertasStockBajo: [],
      resumenPorProductoTotal: 0,
      alertasStockBajoTotal: 0,
      productoPage: 1,
      productoLimit: 10,
      productoTotalPages: 1,
      alertaPage: 1,
      alertaLimit: 10,
      alertaTotalPages: 1,
    });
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
