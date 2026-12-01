import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { plainToInstance } from 'class-transformer';
import { validateOrReject, ValidationError } from 'class-validator';
import { ImagenesProductoService, LIMITE_IMAGEN } from './imagenes-producto.service';
import { ProductosService } from './productos.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  ActualizarProductoDto,
  ActualizarVarianteDto,
  AjustarStockDto,
  CrearProductoDto,
  CrearCategoriaDto,
  VarianteDto,
} from './dto/productos-admin.dto';

@Controller('productos/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class ProductosAdminController {
  constructor(
    private readonly productosService: ProductosService,
    private readonly imagenes: ImagenesProductoService,
  ) {}

  @Post('categorias')
  crearCategoria(@Body() dto: CrearCategoriaDto) {
    return this.productosService.crearCategoria(dto.nombre);
  }

  @Get('inventario')
  listarInventario() {
    return this.productosService.listarInventario();
  }

  @Get('inventario/paginado')
  listarInventarioPaginado(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('categoria') categoria?: string,
    @Query('estado') estado?: string,
  ) {
    return this.productosService.listarInventarioPaginado(page, limit, search, categoria, estado);
  }

  @Patch('inventario/:sku/stock')
  ajustarStock(@Param('sku') sku: string, @Body() dto: AjustarStockDto) {
    return this.productosService.ajustarStock(sku, dto.stock);
  }

  @Patch('inventario/variantes/:sku')
  actualizarVariante(
    @Param('sku') sku: string,
    @Body() dto: ActualizarVarianteDto,
  ) {
    return this.productosService.actualizarVariante(sku, dto);
  }

  @Post('inventario')
  crearProducto(@Body() dto: CrearProductoDto) {
    return this.productosService.crearProducto(dto);
  }

  @Post('inventario/con-imagen')
  @UseInterceptors(FileInterceptor('imagen', {
    limits: { fileSize: LIMITE_IMAGEN, files: 1, fields: 1, fieldSize: 8192 },
  }))
  async crearProductoConImagen(
    @Body('producto') producto: unknown,
    @UploadedFile() imagen?: { buffer: Buffer },
  ) {
    if (!imagen || typeof producto !== 'string') {
      throw new BadRequestException('Envía los datos del producto y una imagen.');
    }
    let datos: unknown;
    try {
      datos = JSON.parse(producto);
    } catch {
      throw new BadRequestException('Los datos del producto no son válidos.');
    }
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
      throw new BadRequestException('Los datos del producto no son válidos.');
    }
    const dto = plainToInstance(CrearProductoDto, datos);
    try {
      await validateOrReject(dto, { whitelist: true });
    } catch (errors) {
      const messages = (items: ValidationError[]): string[] =>
        items.flatMap(({ constraints, children }) => [
          ...Object.values(constraints ?? {}),
          ...messages(children ?? []),
        ]);
      throw new BadRequestException(Array.isArray(errors) ? messages(errors) : 'Producto no válido.');
    }
    const clave = await this.imagenes.guardar(imagen.buffer);
    dto.imagenUrl = `/api/productos/imagenes/${clave}`;
    try {
      return await this.productosService.crearProducto(dto);
    } catch (error) {
      await this.imagenes.eliminar(clave);
      throw error;
    }
  }

  @Patch('inventario/:codigoProducto')
  actualizarProducto(
    @Param('codigoProducto') codigoProducto: string,
    @Body() dto: ActualizarProductoDto,
  ) {
    return this.productosService.actualizarProducto(codigoProducto, dto);
  }

  @Post('inventario/:codigoProducto/variantes')
  agregarVariante(
    @Param('codigoProducto') codigoProducto: string,
    @Body() dto: VarianteDto,
  ) {
    return this.productosService.agregarVariante(codigoProducto, dto);
  }
}
