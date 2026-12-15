import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { ArchivoSubido } from '../common/archivos.types';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  BuscarVendedoresVentaQueryDto,
  ActualizarDocumentoTacDto,
  CrearDocumentoTacDto,
  FirmasDto,
  RegistrarVentaDto,
} from './ventas.dto';
import {
  ListarBoletasQueryDto,
  ListarTacQueryDto,
} from './dto/listar-ventas.dto';
import { VentasService } from './ventas.service';
import { VentasListadoService } from './ventas-listado.service';

@Controller('ventas/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class VentasController {
  constructor(
    private readonly ventasService: VentasService,
    private readonly ventasListado: VentasListadoService,
  ) {}

  /**
   * Sin `page`: arreglo de líneas de venta (comportamiento anterior).
   * Con `page`: boletas paginadas { data, total, page, limit, totalPages }.
   */
  @Get('registro')
  listarRegistro(@Query() query: ListarBoletasQueryDto) {
    return query.page === undefined
      ? this.ventasService.listarRegistroVentas()
      : this.ventasListado.listarBoletas(query);
  }

  @Get('registro/totales')
  totalesRegistro() {
    return this.ventasListado.totalesVentas();
  }

  @Get('vendedores')
  buscarVendedores(@Query() query: BuscarVendedoresVentaQueryDto) {
    return this.ventasService.buscarVendedoresVenta(query.q);
  }

  @Get('registro/paginado')
  listarRegistroPaginado(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('tipo') tipo?: string,
    @Query('orden') orden?: string,
  ) {
    return this.ventasService.listarRegistroVentasPaginado(page, limit, search, tipo, orden);
  }

  @Post('registro')
  registrarVenta(@Body() dto: RegistrarVentaDto) {
    return this.ventasService.registrarVenta(dto);
  }

  @Get('tac/resumen')
  resumenTac() {
    return this.ventasListado.resumenTac();
  }

  /** Sin `page`: arreglo completo. Con `page`: documentos TAC paginados. */
  @Get('tac')
  listarDocumentosTac(@Query() query: ListarTacQueryDto) {
    return query.page === undefined
      ? this.ventasService.listarDocumentosTac()
      : this.ventasListado.listarTac(query);
  }

  @Get('tac/paginado')
  listarDocumentosTacPaginado(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('estado') estado?: string,
    @Query('orden') orden?: string,
  ) {
    return this.ventasService.listarDocumentosTacPaginado(page, limit, search, estado, orden);
  }

  @Post('tac')
  @UseInterceptors(FileInterceptor('archivo'))
  crearDocumentoTac(
    @Body() dto: CrearDocumentoTacDto,
    @UploadedFile() archivo?: ArchivoSubido,
  ) {
    return this.ventasService.crearDocumentoTac(dto, archivo);
  }

  @Patch('tac/:idTac')
  @UseInterceptors(FileInterceptor('archivo'))
  actualizarDocumentoTac(
    @Param('idTac', ParseIntPipe) idTac: number,
    @Body() dto: ActualizarDocumentoTacDto,
    @UploadedFile() archivo?: ArchivoSubido,
  ) {
    return this.ventasService.actualizarDocumentoTac(idTac, dto, archivo);
  }

  @Get('tac/:idTac/archivo')
  async obtenerArchivoTac(
    @Param('idTac', ParseIntPipe) idTac: number,
    @Res({ passthrough: true }) response: Response,
  ) {
    const pdf = await this.ventasService.obtenerArchivoTac(idTac);
    response.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `inline; filename="documento-TAC-${idTac}.pdf"`,
      length: pdf.length,
    });
  }

  @Delete('tac/:idTac')
  eliminarDocumentoTac(@Param('idTac', ParseIntPipe) idTac: number) {
    return this.ventasService.eliminarDocumentoTac(idTac);
  }

  @Patch('tac/:idTac/firmas')
  actualizarFirmas(
    @Param('idTac', ParseIntPipe) idTac: number,
    @Body() dto: FirmasDto,
  ) {
    return this.ventasService.actualizarFirmas(idTac, dto);
  }
}
