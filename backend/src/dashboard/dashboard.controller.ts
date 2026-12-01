import { Controller, Get, Req, UseGuards } from '@nestjs/common';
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
  obtenerResumen(@Req() request: Request) {
    return this.dashboardService.obtenerResumen(request);
  }

  @Get('registro-ventas')
  obtenerRegistroVentas(@Req() request: Request) {
    return this.dashboardService.obtenerRegistroVentas(request);
  }
}
