import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('dashboard/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('resumen')
  obtenerResumen(
    @Req() request: Request,
    @Query('productoPage') productoPage?: string,
    @Query('productoLimit') productoLimit?: string,
    @Query('productoSearch') productoSearch?: string,
    @Query('productoOrder') productoOrder?: string,
    @Query('alertaPage') alertaPage?: string,
    @Query('alertaLimit') alertaLimit?: string,
    @Query('alertaSearch') alertaSearch?: string,
    @Query('alertaEstado') alertaEstado?: string,
    @Query('alertaOrder') alertaOrder?: string,
  ) {
    return this.dashboardService.obtenerResumen(request, { productoPage, productoLimit, productoSearch, productoOrder, alertaPage, alertaLimit, alertaSearch, alertaEstado, alertaOrder });
  }

  @Get('registro-ventas')
  obtenerRegistroVentas(@Req() request: Request) {
    return this.dashboardService.obtenerRegistroVentas(request);
  }
}
