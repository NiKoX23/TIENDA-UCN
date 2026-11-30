import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { Categoria } from './categoria.entity';
import { Producto } from './producto.entity';
import { VarianteProducto } from './variante-producto.entity';
import { paginate } from '../common/pagination';
import {
  ActualizarProductoDto,
  ActualizarVarianteDto,
  CrearProductoDto,
  VarianteDto,
} from './dto/productos-admin.dto';

export interface ItemInventario {
  codigoProducto: string;
  nombre: string;
  marca: string | null;
  categoria: string;
  descripcion: string | null;
  imagenUrl: string | null;
  imagenVarianteUrl: string | null;
  imagenUrlProducto: string | null;
  talla: string;
  color: string | null;
  sku: string;
  activo: boolean;
  costoAdquisicion: number;
  precioVenta: number;
  precioTac: number;
  stock: number;
  stockMinimo: number;
  vendidas: number;
  inicial: number;
  margen: number;
  ingresoVenta: number;
  ingresoTac: number;
  estado: 'CRITICO' | 'BAJO' | 'NORMAL' | 'ALTO';
}

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productoRepository: Repository<Producto>,
    @InjectRepository(Categoria)
    private readonly categoriaRepository: Repository<Categoria>,
    @InjectRepository(VarianteProducto)
    private readonly varianteRepository: Repository<VarianteProducto>,
  ) {}

  async listar() {
    const productos = await this.productoRepository.find({
      where: { activo: true },
      relations: { categoria: true, variantes: true },
      order: { nombre: 'ASC' },
    });

    return productos.flatMap((producto) =>
      producto.variantes.map((variante) => ({
        codigoProducto: producto.codigoProducto,
        nombre: producto.nombre,
        descripcion: producto.descripcion,
        categoria: producto.categoria.nombre,
        precio: producto.precioVenta,
        precioTac: producto.precioTac,
        imagen: variante.imagenUrl || producto.imagenUrl || '/productos/sin-imagen.svg',
        idVariante: variante.idVariante,
        talla: variante.talla,
        color: variante.color,
        sku: variante.sku,
        stock: variante.stock,
      })),
    );
  }

  async listarCategorias(): Promise<{ idCategoria: number; nombre: string }[]> {
    const categorias = await this.categoriaRepository.find({
      order: { nombre: 'ASC' },
    });
    return categorias.map((categoria) => ({
      idCategoria: categoria.idCategoria,
      nombre: categoria.nombre,
    }));
  }

  async crearCategoria(nombre: string) {
    const nombreNormalizado = nombre.toLocaleLowerCase('es-CL');
    return this.categoriaRepository.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`categoria:${nombreNormalizado}`]);
      const categorias = manager.getRepository(Categoria);
      const existente = await categorias.existsBy({
        nombre: Raw((column) => `LOWER(${column}) = :nombre`, { nombre: nombreNormalizado }),
      });
      if (existente) throw new ConflictException('Ya existe una categoría con ese nombre.');
      const categoria = await categorias.save(categorias.create({ nombre }));
      return { idCategoria: categoria.idCategoria, nombre: categoria.nombre };
    });
  }

  async listarInventario(): Promise<ItemInventario[]> {
    const ventasPorVariante: Array<{ id_variante: string; vendidas: string }> =
      await this.productoRepository.manager.query(
        'SELECT id_variante, COALESCE(SUM(cantidad), 0)::int AS vendidas FROM salidas GROUP BY id_variante',
      );
    const vendidasPorVariante = new Map<number, number>(
      ventasPorVariante.map((fila) => [
        Number(fila.id_variante),
        Number(fila.vendidas),
      ]),
    );

    const productos = await this.productoRepository.find({
      relations: { categoria: true, variantes: true },
      order: { nombre: 'ASC' },
    });

    const items: ItemInventario[] = [];
    for (const producto of productos) {
      for (const variante of producto.variantes) {
        const vendidas = vendidasPorVariante.get(variante.idVariante) ?? 0;
        const precioTac = producto.precioTac ?? 0;
        const stock = variante.stock;
        const inicial = stock + vendidas;
        const margen = producto.precioVenta - precioTac;
        const estado: ItemInventario['estado'] =
          stock <= 5
            ? 'CRITICO'
            : stock <= 20
              ? 'BAJO'
              : stock <= 50
                ? 'NORMAL'
                : 'ALTO';

        items.push({
          codigoProducto: producto.codigoProducto,
          nombre: producto.nombre,
          marca: producto.marca,
          categoria: producto.categoria.nombre,
          descripcion: producto.descripcion,
          imagenUrl: variante.imagenUrl || producto.imagenUrl,
          imagenVarianteUrl: variante.imagenUrl,
          imagenUrlProducto: producto.imagenUrl,
          talla: variante.talla,
          color: variante.color,
          sku: variante.sku,
          activo: producto.activo,
          costoAdquisicion: producto.costoAdquisicion,
          precioVenta: producto.precioVenta,
          precioTac,
          stock,
          stockMinimo: variante.stockMinimo,
          vendidas,
          inicial,
          margen,
          ingresoVenta: vendidas * producto.precioVenta,
          ingresoTac: vendidas * precioTac,
          estado,
        });
      }
    }

    return items;
  }

  async listarInventarioPaginado(
    page?: string,
    limit?: string,
    search = '',
    categoria = '',
    estado = '',
  ) {
    const items = await this.listarInventario();
    const grupos = new Map<string, ItemInventario[]>();
    for (const item of items) {
      const variantes = grupos.get(item.codigoProducto) ?? [];
      variantes.push(item);
      grupos.set(item.codigoProducto, variantes);
    }
    const termino = search.trim().toLocaleLowerCase('es-CL');
    const filtrados = [...grupos.values()].filter((variantes) => {
      const producto = variantes[0];
      const stock = variantes.reduce((total, item) => total + item.stock, 0);
      const grupoEstado = variantes.every((item) => item.stock === 0)
        ? 'AGOTADO'
        : variantes.some((item) => item.stock > 0 && item.estado === 'CRITICO')
          ? 'CRITICO'
          : variantes.some((item) => item.estado === 'BAJO')
            ? 'BAJO'
            : variantes.every((item) => item.estado === 'ALTO')
              ? 'ALTO'
              : 'NORMAL';
      const coincideTexto = !termino || `${producto.nombre} ${variantes.map((item) => item.sku).join(' ')}`
        .toLocaleLowerCase('es-CL').includes(termino);
      return coincideTexto && (!categoria || producto.categoria === categoria)
        && (!estado || grupoEstado === estado);
    });
    const pagina = paginate(filtrados, page, limit);
    const resumen = {
      stockTotal: items.reduce((total, item) => total + item.stock, 0),
      valorInventario: items.reduce((total, item) => total + item.costoAdquisicion * item.stock, 0),
      variantesCriticas: items.filter((item) => item.stock > 0 && item.estado === 'CRITICO').length,
    };
    return { ...pagina, items: pagina.items.flat(), summary: resumen };
  }

  async ajustarStock(sku: string, stock: number) {
    const variante = await this.varianteRepository.findOne({ where: { sku } });
    if (!variante) {
      throw new NotFoundException(`Variante con SKU ${sku} no encontrada`);
    }

    variante.stock = stock;
    const guardada = await this.varianteRepository.save(variante);
    return {
      idVariante: guardada.idVariante,
      sku: guardada.sku,
      stock: guardada.stock,
    };
  }

  async actualizarVariante(sku: string, dto: ActualizarVarianteDto) {
    const variante = await this.varianteRepository.findOne({ where: { sku } });
    if (!variante) {
      throw new NotFoundException(`Variante con SKU ${sku} no encontrada`);
    }

    if (dto.talla !== undefined) variante.talla = dto.talla.trim() || 'unica';
    if (dto.color !== undefined) variante.color = dto.color.trim() || null;
    if (dto.imagenUrl !== undefined)
      variante.imagenUrl = dto.imagenUrl.trim() || null;
    if (dto.stock !== undefined) variante.stock = dto.stock;

    const guardada = await this.varianteRepository.save(variante);
    return {
      sku: guardada.sku,
      talla: guardada.talla,
      color: guardada.color,
      imagenUrl: guardada.imagenUrl,
      stock: guardada.stock,
      stockMinimo: guardada.stockMinimo,
    };
  }

  async crearProducto(dto: CrearProductoDto) {
    const codigoProducto = dto.codigoProducto.trim().toUpperCase();

    const existente = await this.productoRepository.findOne({
      where: { codigoProducto },
    });
    if (existente) {
      throw new ConflictException(
        `Ya existe un producto con código ${codigoProducto}`,
      );
    }

    const categoria = await this.categoriaRepository.findOne({
      where: { idCategoria: dto.idCategoria },
    });
    if (!categoria) {
      throw new BadRequestException('Categoría no válida');
    }

    const sku = dto.variante.sku.trim().toUpperCase();
    const varianteExistente = await this.varianteRepository.findOne({
      where: { sku },
    });
    if (varianteExistente) {
      throw new ConflictException(`Ya existe una variante con SKU ${sku}`);
    }

    return this.productoRepository.manager.transaction(async (manager) => {
      const productos = manager.getRepository(Producto);
      const variantes = manager.getRepository(VarianteProducto);
      const producto = await productos.save(productos.create({
        codigoProducto,
        categoria,
        nombre: dto.nombre.trim(),
        descripcion: dto.descripcion?.trim() || null,
        marca: dto.marca?.trim() || null,
        costoAdquisicion: dto.costoAdquisicion,
        precioVenta: dto.precioVenta,
        precioTac: dto.precioTac ?? null,
        imagenUrl: dto.imagenUrl?.trim() || null,
        activo: dto.activo ?? true,
      }));

      await variantes.save(variantes.create({
        producto,
        talla: dto.variante.talla.trim() || 'unica',
        color: dto.variante.color?.trim() || null,
        sku,
        stock: dto.variante.stock,
        stockMinimo: dto.variante.stockMinimo,
      }));

      return { codigoProducto: producto.codigoProducto, nombre: producto.nombre };
    });
  }

  async actualizarProducto(codigoProducto: string, dto: ActualizarProductoDto) {
    const producto = await this.productoRepository.findOne({
      where: { codigoProducto },
      relations: { categoria: true },
    });
    if (!producto) {
      throw new NotFoundException(`Producto ${codigoProducto} no encontrado`);
    }

    if (dto.idCategoria !== undefined) {
      const categoria = await this.categoriaRepository.findOne({
        where: { idCategoria: dto.idCategoria },
      });
      if (!categoria) {
        throw new BadRequestException('Categoría no válida');
      }
      producto.categoria = categoria;
    }
    if (dto.nombre !== undefined) producto.nombre = dto.nombre.trim();
    if (dto.descripcion !== undefined)
      producto.descripcion = dto.descripcion.trim() || null;
    if (dto.marca !== undefined) producto.marca = dto.marca.trim() || null;
    if (dto.costoAdquisicion !== undefined)
      producto.costoAdquisicion = dto.costoAdquisicion;
    if (dto.precioVenta !== undefined) producto.precioVenta = dto.precioVenta;
    if (dto.precioTac !== undefined) producto.precioTac = dto.precioTac;
    if (dto.imagenUrl !== undefined)
      producto.imagenUrl = dto.imagenUrl.trim() || null;
    if (dto.activo !== undefined) producto.activo = dto.activo;

    const guardado = await this.productoRepository.save(producto);
    return {
      codigoProducto: guardado.codigoProducto,
      nombre: guardado.nombre,
      activo: guardado.activo,
    };
  }

  async agregarVariante(codigoProducto: string, dto: VarianteDto) {
    const producto = await this.productoRepository.findOne({
      where: { codigoProducto },
    });
    if (!producto) {
      throw new NotFoundException(`Producto ${codigoProducto} no encontrado`);
    }

    const sku = dto.sku.trim().toUpperCase();
    const varianteExistente = await this.varianteRepository.findOne({
      where: { sku },
    });
    if (varianteExistente) {
      throw new ConflictException(`Ya existe una variante con SKU ${sku}`);
    }

    const variante = await this.varianteRepository.save(
      this.varianteRepository.create({
        producto,
        talla: dto.talla.trim() || 'unica',
        color: dto.color?.trim() || null,
        sku,
        stock: dto.stock,
        stockMinimo: dto.stockMinimo,
      }),
    );

    return {
      idVariante: variante.idVariante,
      sku: variante.sku,
      stock: variante.stock,
    };
  }
}
