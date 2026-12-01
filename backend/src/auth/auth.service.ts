import {
  Injectable,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager, In, Raw, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Usuario } from './usuario.entity';
import { RolPendiente } from './rol-pendiente.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { VendedorBiblioteca } from '../reservas/vendedor-biblioteca.entity';
import { HorarioVenta } from '../reservas/horario-venta.entity';
import { ListarUsuariosQueryDto } from './dto/listar-usuarios.dto';
import { RolUsuario } from './dto/admin-rol.dto';
import {
  crearPagina,
  patronBusqueda,
  resolverPagina,
  type Pagina,
} from '../common/paginacion';

type UsuarioAdminPublico = Pick<
  Usuario,
  'uid' | 'nombre' | 'email' | 'proveedorAuth' | 'fechaRegistro'
> & {
  esAdmin: boolean;
  esVendedor: boolean;
};

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario)
    private usuarioRepository: Repository<Usuario>,
    @InjectRepository(VendedorBiblioteca)
    private vendedorRepository: Repository<VendedorBiblioteca>,
    private jwtService: JwtService,
    private config: ConfigService,
    private dataSource: DataSource,
  ) {}

  private emailExacto(email: string) {
    return Raw((column) => `LOWER(${column}) = :email`, { email });
  }

  private transaccionPorEmail<T>(email: string, trabajo: (manager: EntityManager) => Promise<T>) {
    return this.usuarioRepository.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`roles:${email}`]);
      return trabajo(manager);
    });
  }

  async register(dto: RegisterDto) {
    const email = this.normalizarEmail(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const usuario = await this.transaccionPorEmail(email, async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      if (await usuarios.existsBy({ email: this.emailExacto(email) })) {
        throw new ConflictException('Ese correo ya está registrado');
      }
      const pendiente = await manager.findOneBy(RolPendiente, { email });
      const nuevo = await usuarios.save(
        usuarios.create({
          nombre: dto.nombre,
          email,
          passwordHash,
          esAdmin: false,
        }),
      );
      if (pendiente && !pendiente.esAdmin) {
        await manager.delete(RolPendiente, { email });
      }
      return nuevo;
    });
    return this.generarToken(usuario);
  }

  async login(dto: LoginDto) {
    const usuario = await this.usuarioRepository.findOne({
      where: { email: this.emailExacto(this.normalizarEmail(dto.email)) },
    });

    if (!usuario) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    const coincide = usuario.passwordHash
      ? await bcrypt.compare(dto.password, usuario.passwordHash)
      : false;

    if (!coincide) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    return this.generarToken(usuario);
  }

  async updateProfile(uid: number, dto: UpdateProfileDto) {
    const usuario = await this.usuarioRepository.findOne({ where: { uid } });
    if (!usuario) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    const email = this.normalizarEmail(dto.email);
    const passwordHash = dto.password ? await bcrypt.hash(dto.password, 10) : undefined;
    await this.transaccionPorEmail(email, async (manager) => {
      if (email !== this.normalizarEmail(usuario.email)) {
        const ocupado = await manager.existsBy(Usuario, { email: this.emailExacto(email) });
        const reservado = await manager.existsBy(RolPendiente, { email });
        if (ocupado || reservado || this.obtenerEmailsAdmin().includes(email)) {
          throw new ConflictException('Ese correo no está disponible');
        }
      }
      usuario.nombre = dto.nombre.trim();
      usuario.email = email;
      if (passwordHash) usuario.passwordHash = passwordHash;
      await manager.update(Usuario, { uid }, {
        nombre: usuario.nombre,
        email,
        ...(passwordHash ? { passwordHash } : {}),
      });
    });
    return this.generarToken(usuario);
  }

  async loginConGoogle(usuarioGoogle: {
    googleId: string;
    nombre: string;
    email: string;
    emailVerificado: boolean;
  }) {
    if (!usuarioGoogle.emailVerificado) {
      throw new UnauthorizedException(
        'Se requiere un correo de Google verificado',
      );
    }

    const email = this.normalizarEmail(usuarioGoogle.email);
    const usuario = await this.transaccionPorEmail(email, async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      const vinculado = await usuarios.findOneBy({ googleId: usuarioGoogle.googleId });
      let resultado: Usuario;
      if (vinculado) {
        resultado = vinculado;
      } else {
        const existente = await usuarios.findOneBy({
          email: this.emailExacto(email),
        });
        if (existente) {
          if (existente.googleId) {
            throw new UnauthorizedException(
              'La cuenta ya está vinculada a otro perfil de Google',
            );
          }
          existente.googleId = usuarioGoogle.googleId;
          existente.proveedorAuth = 'google';
          resultado = await usuarios.save(existente);
        } else {
          resultado = await usuarios.save(
            usuarios.create({
              nombre: usuarioGoogle.nombre,
              email,
              googleId: usuarioGoogle.googleId,
              proveedorAuth: 'google',
              passwordHash: null,
              esAdmin: false,
            }),
          );
        }
      }
      resultado.esAdmin = this.esAdminVerificado(resultado);
      await usuarios.save(resultado);
      await manager.delete(RolPendiente, { email });
      return resultado;
    });
    return this.generarToken(usuario, email);
  }

  async precargarUsuario(uid: number, correo: string, esAdmin: boolean) {
    const email = this.normalizarEmail(correo);
    return this.transaccionPorEmail(email, async (manager) => {
      this.validarRolConfigurado(email, esAdmin);
      const usuario = await manager.findOneBy(Usuario, { email: this.emailExacto(email) });
      if (usuario) {
        if (uid === usuario.uid) throw new ForbiddenException('No puedes cambiar tu propio rol');
        const esAdminVerificado = this.esAdminVerificado(usuario);
        await manager.update(Usuario, { uid: usuario.uid }, {
          esAdmin: esAdmin && esAdminVerificado,
        });
        if (esAdmin && !esAdminVerificado) {
          await manager.upsert(
            RolPendiente,
            { email, esAdmin: true, codigoHash: null },
            ['email'],
          );
        } else {
          await manager.delete(RolPendiente, { email });
        }
        return {
          estado: esAdmin && !esAdminVerificado ? 'pendiente' : 'actualizado',
          email,
          esAdmin: esAdmin && esAdminVerificado,
        } as const;
      }
      await manager.upsert(RolPendiente, {
        email,
        esAdmin,
        codigoHash: null,
      }, ['email']);
      return { estado: 'pendiente', email, esAdmin } as const;
    });
  }

  private validarRolConfigurado(email: string, esAdmin: boolean) {
    const adminConfigurado = this.obtenerEmailsAdmin().includes(email);
    if (esAdmin && !adminConfigurado) {
      throw new ForbiddenException(
        'Para precargar un administrador, el correo debe estar definido en ADMIN_EMAILS.',
      );
    }
    if (!esAdmin && adminConfigurado) {
      throw new ForbiddenException('Este correo está configurado como administrador en ADMIN_EMAILS.');
    }
  }

  private obtenerEmailsAdmin(): string[] {
    const raw = this.config.get<string>('ADMIN_EMAILS', '');
    return raw
      .split(',')
      .map((email) => this.normalizarEmail(email))
      .filter(Boolean);
  }

  private esAdminVerificado(
    usuario: Pick<Usuario, 'email' | 'googleId'>,
  ): boolean {
    return (
      Boolean(usuario.googleId) &&
      this.obtenerEmailsAdmin().includes(this.normalizarEmail(usuario.email))
    );
  }

  private aUsuarioPublico(
    usuario: Usuario,
  ): Omit<UsuarioAdminPublico, 'esVendedor'> {
    return {
      uid: usuario.uid,
      nombre: usuario.nombre,
      email: usuario.email,
      proveedorAuth: usuario.proveedorAuth,
      esAdmin: this.esAdminVerificado(usuario),
      fechaRegistro: usuario.fechaRegistro,
    };
  }

  private async aUsuariosPublicos(
    usuarios: Usuario[],
  ): Promise<UsuarioAdminPublico[]> {
    if (usuarios.length === 0) return [];

    const vendedores = await this.vendedorRepository.find({
      where: { usuario: { uid: In(usuarios.map(({ uid }) => uid)) } },
      relations: { usuario: true },
      select: { idVendedor: true, usuario: { uid: true } },
    });
    const uidsVendedores = new Set(
      vendedores.flatMap((vendedor) =>
        vendedor.usuario ? [vendedor.usuario.uid] : [],
      ),
    );

    return usuarios.map((usuario) => ({
      ...this.aUsuarioPublico(usuario),
      esVendedor: uidsVendedores.has(usuario.uid),
    }));
  }

  /**
   * Sin `page`: arreglo completo (comportamiento anterior).
   * Con `page`: { data, total, page, limit, totalPages }.
   */
  async listarUsuarios(
    query: ListarUsuariosQueryDto & { page: number },
  ): Promise<Pagina<UsuarioAdminPublico>>;
  async listarUsuarios(
    query?: ListarUsuariosQueryDto,
  ): Promise<UsuarioAdminPublico[] | Pagina<UsuarioAdminPublico>>;
  async listarUsuarios(query: ListarUsuariosQueryDto = {}) {
    if (query.page === undefined) {
      const usuarios = await this.usuarioRepository.find({
        order: { fechaRegistro: 'ASC' },
      });
      return this.aUsuariosPublicos(usuarios);
    }

    const { page, limit, offset } = resolverPagina(query);
    const patron = patronBusqueda(query.q);
    const consulta = this.usuarioRepository.createQueryBuilder('u');
    if (patron) {
      consulta.andWhere('(u.nombre ILIKE :patron OR u.email ILIKE :patron)', {
        patron,
      });
    }
    if (query.rol) {
      const emailsAdmin = this.obtenerEmailsAdmin();
      const filtroAdminVerificado =
        '(LOWER(u.email) IN (:...emailsAdmin) AND u.googleId IS NOT NULL)';
      if (query.rol === 'admin') {
        if (emailsAdmin.length === 0) {
          consulta.andWhere('1 = 0');
        } else {
          consulta.andWhere(filtroAdminVerificado, {
            emailsAdmin,
          });
        }
      } else if (query.rol === 'vendedor') {
        consulta.innerJoin(
          VendedorBiblioteca,
          'vendedor',
          'vendedor.uid = u.uid',
        );
      } else {
        if (emailsAdmin.length > 0) {
          consulta.andWhere(`NOT ${filtroAdminVerificado}`, { emailsAdmin });
        }
        consulta.andWhere(
          'NOT EXISTS (SELECT 1 FROM vendedores_biblioteca vendedor WHERE vendedor.uid = u.uid)',
        );
      }
    }
    const [usuarios, total] = await consulta
      .orderBy('u.fechaRegistro', 'ASC')
      .addOrderBy('u.uid', 'ASC')
      .skip(offset)
      .take(limit)
      .getManyAndCount();

    return crearPagina(
      await this.aUsuariosPublicos(usuarios),
      total,
      page,
      limit,
    );
  }

  async listarUsuariosPaginado(query: ListarUsuariosQueryDto = {}) {
    const pagina = await this.listarUsuarios({
      ...query,
      page: query.page ?? 1,
    });

    return {
      items: pagina.data,
      page: pagina.page,
      limit: pagina.limit,
      total: pagina.total,
      totalPages: pagina.totalPages,
    };
  }

  async cambiarRolAdmin(uid: number, nuevoUid: number, role: RolUsuario) {
    if (uid === nuevoUid) {
      throw new ForbiddenException(
        'No puedes cambiar tu propio rol de administrador',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      const usuario = await usuarios.findOne({
        where: { uid: nuevoUid },
        lock: { mode: 'pessimistic_write' },
      });
      if (!usuario) {
        throw new NotFoundException('Usuario no encontrado');
      }

      const esAdminVerificado = this.esAdminVerificado(usuario);
      if (role === 'admin' && !esAdminVerificado) {
        throw new ForbiddenException(
          'El correo debe estar definido en ADMIN_EMAILS y vinculado con Google verificado',
        );
      }
      if (esAdminVerificado && role !== 'admin') {
        throw new ForbiddenException(
          'No puedes quitar el rol del administrador configurado',
        );
      }

      const vendedores = manager.getRepository(VendedorBiblioteca);
      const vendedor = await vendedores.findOne({
        where: { usuario: { uid: usuario.uid } },
      });

      if (role === 'vendedor' && !vendedor) {
        await vendedores.save(
          vendedores.create({
            nombre: usuario.nombre.trim(),
            usuario,
            activo: true,
          }),
        );
      } else if (role !== 'vendedor' && vendedor) {
        await manager
          .getRepository(HorarioVenta)
          .delete({ idVendedor: vendedor.idVendedor });
        await vendedores.delete({ idVendedor: vendedor.idVendedor });
      }

      usuario.esAdmin = esAdminVerificado;
      await usuarios.save(usuario);

      return {
        uid: usuario.uid,
        role,
        esAdmin: esAdminVerificado,
        esVendedor: role === 'vendedor',
      };
    });
  }

  async eliminarUsuarioAdmin(uid: number, usuarioUid: number) {
    if (uid === usuarioUid) {
      throw new ForbiddenException('No puedes eliminar tu propia cuenta');
    }

    const usuario = await this.usuarioRepository.findOne({
      where: { uid: usuarioUid },
    });
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (this.esAdminVerificado(usuario)) {
      throw new ForbiddenException(
        'Quita el correo de ADMIN_EMAILS antes de eliminar este usuario',
      );
    }

    await this.usuarioRepository.manager.transaction(async (manager) => {
      // Conserva historial de clientes y alertas sin dejar referencias al usuario eliminado.
      await manager.query('UPDATE clientes SET uid = NULL WHERE uid = $1', [
        usuarioUid,
      ]);
      const [{ existe: existenAlertasStock }] = await manager.query(
        "SELECT to_regclass('alertas_stock') IS NOT NULL AS existe",
      );
      if (existenAlertasStock) {
        await manager.query(
          'UPDATE alertas_stock SET uid_resuelve = NULL WHERE uid_resuelve = $1',
          [usuarioUid],
        );
      }
      await manager.delete(Usuario, { uid: usuarioUid });
    });

    return { uid: usuarioUid, eliminado: true };
  }

  private async generarToken(
    usuario: Usuario,
    correoGoogleVerificado?: string,
  ) {
    const esVendedor = Boolean(
      await this.vendedorRepository.findOne({
        where: { usuario: { uid: usuario.uid } },
        select: { idVendedor: true },
      }),
    );
    const email = correoGoogleVerificado
      ? this.normalizarEmail(correoGoogleVerificado)
      : usuario.email;
    const esAdmin =
      Boolean(correoGoogleVerificado) &&
      this.obtenerEmailsAdmin().includes(email.toLowerCase());
    const payload = {
      sub: usuario.uid,
      email,
      nombre: usuario.nombre,
      esAdmin,
      emailVerificadoGoogle: Boolean(correoGoogleVerificado),
      esVendedor,
    };

    return {
      access_token: this.jwtService.sign(payload),
      usuario: {
        uid: usuario.uid,
        nombre: usuario.nombre,
        email,
        esAdmin,
        esVendedor,
      },
    };
  }

  private normalizarEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
