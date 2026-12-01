import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { RegistroVentaAnalitica, ResumenDashboard } from './resumen.types';

@Injectable()
export class DashboardService {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.get<string>('ANALITICA_URL') ?? 'http://localhost:8000';
  }

  async obtenerResumen(request: Request): Promise<ResumenDashboard> {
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
      return (await response.json()) as ResumenDashboard;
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
