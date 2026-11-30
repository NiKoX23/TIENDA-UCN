import { Controller, Get, Header, Param } from '@nestjs/common';
import { ProductosService } from './productos.service';
import { ImagenesProductoService } from './imagenes-producto.service';

@Controller('productos')
export class ProductosController {
  constructor(
    private readonly productosService: ProductosService,
    private readonly imagenes: ImagenesProductoService,
  ) {}

  @Get('imagenes/:clave')
  @Header('Cache-Control', 'public, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  obtenerImagen(@Param('clave') clave: string) {
    return this.imagenes.obtener(clave);
  }

  @Get()
  listar() {
    return this.productosService.listar();
  }

  @Get('categorias')
  listarCategorias() {
    return this.productosService.listarCategorias();
  }
}
