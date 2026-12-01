import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { RegistroVentaAnalitica, ResumenDashboard } from './resumen.types';
import { paginate } from '../common/pagination';

interface ResumenPaginadoQuery {
  productoPage?: string; productoLimit?: string; productoSearch?: string; productoOrder?: string;
  alertaPage?: string; alertaLimit?: string; alertaSearch?: string; alertaEstado?: string; alertaOrder?: string;
}

@Injectable()
export class DashboardService {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.get<string>('ANALITICA_URL') ?? 'http://localhost:8000';
  }

  async obtenerResumen(
    request: Request,
    query: ResumenPaginadoQuery = {},
  ): Promise<ResumenDashboard & { resumenPorProductoTotal: number; alertasStockBajoTotal: number; productoPage: number; productoLimit: number; productoTotalPages: number; alertaPage: number; alertaLimit: number; alertaTotalPages: number }> {
    const control = new AbortController();
    const timeout = setTimeout(() => control.abort(), 5000);
    try {
      const response = await fetch(`${this.url}/resumen`, {
        headers: this.authHeaders(request),
        signal: control.signal,
      });
      if (!response.ok) {
        throw new Error(`analitica respondió ${response.status}`);
      }
      const resumen = (await response.json()) as ResumenDashboard;
      const terminoProducto = query.productoSearch?.trim().toLocaleLowerCase('es-CL') ?? '';
      const productos = resumen.resumenPorProducto
        .filter((item) => !terminoProducto || `${item.nombre} ${item.codigoProducto}`.toLocaleLowerCase('es-CL').includes(terminoProducto))
        .sort((a, b) => {
          if (query.productoOrder === 'stock') return a.stock - b.stock;
          if (query.productoOrder === 'vendidos') return b.vendidos - a.vendidos;
          if (query.productoOrder === 'porcentaje') return b.porcentajeVendido - a.porcentajeVendido;
          if (query.productoOrder === 'nombre') return a.nombre.localeCompare(b.nombre, 'es-CL');
          return b.ingresoNormal - a.ingresoNormal;
        });
      const terminoAlerta = query.alertaSearch?.trim().toLocaleLowerCase('es-CL') ?? '';
      const alertas = resumen.alertasStockBajo
        .filter((item) => {
          const coincideTexto = !terminoAlerta || `${item.nombre} ${item.codigoProducto} ${item.talla} ${item.color ?? ''}`.toLocaleLowerCase('es-CL').includes(terminoAlerta);
          const estado = item.stock === 0 ? 'agotado' : item.estado.toLocaleLowerCase('es-CL');
          return coincideTexto && (!query.alertaEstado || query.alertaEstado === 'todos' || estado === query.alertaEstado);
        })
        .sort((a, b) => {
          if (query.alertaOrder === 'nombre-az') return a.nombre.localeCompare(b.nombre, 'es-CL');
          if (query.alertaOrder === 'nombre-za') return b.nombre.localeCompare(a.nombre, 'es-CL');
          if (query.alertaOrder === 'stock') return a.stock - b.stock;
          const prioridad = (item: typeof a) => item.stock === 0 ? 0 : item.estado === 'CRITICO' ? 1 : item.estado === 'BAJO' ? 2 : 3;
          return prioridad(a) - prioridad(b);
        });
      const paginaProductos = paginate(productos, query.productoPage, query.productoLimit);
      const paginaAlertas = paginate(alertas, query.alertaPage, query.alertaLimit);
      return {
        ...resumen,
        resumenPorProducto: paginaProductos.items,
        alertasStockBajo: paginaAlertas.items,
        resumenPorProductoTotal: paginaProductos.total,
        alertasStockBajoTotal: paginaAlertas.total,
        productoPage: paginaProductos.page,
        productoLimit: paginaProductos.limit,
        productoTotalPages: paginaProductos.totalPages,
        alertaPage: paginaAlertas.page,
        alertaLimit: paginaAlertas.limit,
        alertaTotalPages: paginaAlertas.totalPages,
      };
    } catch (error) {
      throw new ServiceUnavailableException(
        `No se pudo obtener el resumen desde el servicio de analítica: ${
          (error as Error).message
        }`,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async obtenerRegistroVentas(request: Request): Promise<RegistroVentaAnalitica[]> {
    const control = new AbortController();
    const timeout = setTimeout(() => control.abort(), 5000);
    try {
      const response = await fetch(`${this.url}/registro-ventas`, {
        headers: this.authHeaders(request),
        signal: control.signal,
      });
      if (!response.ok) {
        throw new Error(`analitica respondió ${response.status}`);
      }
      return (await response.json()) as RegistroVentaAnalitica[];
    } catch (error) {
      throw new ServiceUnavailableException(
        `No se pudo obtener el historial de ventas desde analítica: ${
          (error as Error).message
        }`,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private authHeaders(request: Request): Record<string, string> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const authorization = request.headers.authorization;
    const cookie = request.headers.cookie;
    if (authorization) headers.Authorization = authorization;
    if (cookie) headers.Cookie = cookie;
    return headers;
  }
}
