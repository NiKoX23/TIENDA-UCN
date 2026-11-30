import {
  Injectable,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { EntityManager, Repository, Raw } from 'typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Usuario } from './usuario.entity';
import { CREAR_TABLA_ROLES_PENDIENTES, RolPendiente } from './rol-pendiente.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { paginate } from '../common/pagination';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectRepository(Usuario)
    private usuarioRepository: Repository<Usuario>,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.usuarioRepository.manager.transaction(async (manager) => {
      await manager.query("SELECT pg_advisory_xact_lock(hashtext('roles_pendientes:esquema'))");
      const [{ existe }] = await manager.query(
        "SELECT to_regclass('roles_pendientes') IS NOT NULL AS existe",
      );
      if (!existe) await manager.query(CREAR_TABLA_ROLES_PENDIENTES);
    });
    await this.aplicarAdminsAutomaticos();
  }

  private emailExacto(email: string) {
    return Raw((column) => `LOWER(${column}) = :email`, { email });
  }

  private transaccionPorEmail<T>(email: string, trabajo: (manager: EntityManager) => Promise<T>) {
    return this.usuarioRepository.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`roles:${email}`]);
      return trabajo(manager);
    });
  }

  private hashCodigo(codigo: string) {
    return createHash('sha256').update(codigo.trim()).digest('hex');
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
      const adminConfigurado = this.obtenerEmailsAdmin().includes(email);
      const esAdmin = pendiente?.esAdmin ?? adminConfigurado;
      if (esAdmin) {
        const codigoInicial = this.config.get<string>('ADMIN_BOOTSTRAP_CODE')?.trim();
        const codigoEsperado = pendiente
          ? pendiente.codigoHash
          : codigoInicial && adminConfigurado ? this.hashCodigo(codigoInicial) : null;
        if (!dto.codigoActivacion || !codigoEsperado ||
            this.hashCodigo(dto.codigoActivacion) !== codigoEsperado) {
          throw new ForbiddenException('Para registrar este correo, usa un código de activación válido o inicia sesión con Google.');
        }
      }
      const nuevo = await usuarios.save(usuarios.create({ nombre: dto.nombre, email, passwordHash, esAdmin }));
      if (pendiente) await manager.delete(RolPendiente, { email });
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
  }) {
    const email = this.normalizarEmail(usuarioGoogle.email);
    const usuario = await this.transaccionPorEmail(email, async (manager) => {
      const usuarios = manager.getRepository(Usuario);
      const vinculado = await usuarios.findOneBy({ googleId: usuarioGoogle.googleId });
      if (vinculado) return vinculado;
      const existente = await usuarios.findOneBy({ email: this.emailExacto(email) });
      if (existente) {
        if (existente.googleId) throw new UnauthorizedException('La cuenta ya está vinculada a otro perfil de Google');
        await usuarios.update({ uid: existente.uid }, { googleId: usuarioGoogle.googleId, proveedorAuth: 'google' });
        return existente;
      }
      const pendiente = await manager.findOneBy(RolPendiente, { email });
      const nuevo = await usuarios.save(usuarios.create({
        nombre: usuarioGoogle.nombre,
        email,
        googleId: usuarioGoogle.googleId,
        proveedorAuth: 'google',
        passwordHash: null,
        esAdmin: pendiente?.esAdmin ?? this.obtenerEmailsAdmin().includes(email),
      }));
      if (pendiente) await manager.delete(RolPendiente, { email });
      return nuevo;
    });
    return this.generarToken(usuario);
  }

  async precargarUsuario(uid: number, correo: string, esAdmin: boolean) {
    const email = this.normalizarEmail(correo);
    return this.transaccionPorEmail(email, async (manager) => {
      this.validarRolConfigurado(email, esAdmin);
      const usuario = await manager.findOneBy(Usuario, { email: this.emailExacto(email) });
      if (usuario) {
        if (uid === usuario.uid) throw new ForbiddenException('No puedes cambiar tu propio rol');
        await manager.update(Usuario, { uid: usuario.uid }, { esAdmin });
        await manager.delete(RolPendiente, { email });
        return { estado: 'actualizado', email, esAdmin } as const;
      }
      const codigoActivacion = esAdmin ? randomBytes(18).toString('base64url') : undefined;
      await manager.upsert(RolPendiente, {
        email,
        esAdmin,
        codigoHash: codigoActivacion ? this.hashCodigo(codigoActivacion) : null,
      }, ['email']);
      return { estado: 'pendiente', email, esAdmin, codigoActivacion } as const;
    });
  }

  private validarRolConfigurado(email: string, esAdmin: boolean) {
    if (!esAdmin && this.obtenerEmailsAdmin().includes(email)) {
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

  private async aplicarAdminsAutomaticos() {
    const emails = this.obtenerEmailsAdmin();
    if (!emails.length) return;

    for (const email of emails) {
      const usuario = await this.usuarioRepository.findOne({
        where: { email: this.emailExacto(email) },
      });
      if (usuario && !usuario.esAdmin) {
        await this.usuarioRepository.update({ uid: usuario.uid }, { esAdmin: true });
      }
    }
  }

  async listarUsuarios() {
    const usuarios = await this.usuarioRepository.find({
      order: { fechaRegistro: 'ASC' },
    });
    return usuarios.map(
      ({ uid, nombre, email, proveedorAuth, esAdmin, fechaRegistro }) => ({
        uid,
        nombre,
        email,
        proveedorAuth,
        esAdmin,
        fechaRegistro,
      }),
    );
  }

  async listarUsuariosPaginado(page?: string, limit?: string) {
    return paginate(await this.listarUsuarios(), page, limit);
  }

  async cambiarRolAdmin(uid: number, nuevoUid: number, esAdmin: boolean) {
    if (uid === nuevoUid) {
      throw new ForbiddenException(
        'No puedes cambiar tu propio rol de administrador',
      );
    }

    const usuario = await this.usuarioRepository.findOne({
      where: { uid: nuevoUid },
    });
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    this.validarRolConfigurado(this.normalizarEmail(usuario.email), esAdmin);
    await this.usuarioRepository.update({ uid: nuevoUid }, { esAdmin });

    return { uid: usuario.uid, esAdmin };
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

    if (usuario.esAdmin) {
      const cantidadAdmins = await this.usuarioRepository.countBy({ esAdmin: true });
      if (cantidadAdmins <= 1) {
        throw new ForbiddenException('No puedes eliminar al único administrador');
      }
    }

    await this.usuarioRepository.manager.transaction(async (manager) => {
      // Conserva historial de clientes y alertas sin dejar referencias al usuario eliminado.
      await manager.query(
        'UPDATE clientes SET uid = NULL WHERE uid = $1',
        [usuarioUid],
      );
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

  private generarToken(usuario: Usuario) {
    const payload = {
      sub: usuario.uid,
      email: usuario.email,
      nombre: usuario.nombre,
      esAdmin: usuario.esAdmin,
    };

    return {
      access_token: this.jwtService.sign(payload),
      usuario: {
        uid: usuario.uid,
        nombre: usuario.nombre,
        email: usuario.email,
        esAdmin: usuario.esAdmin,
      },
    };
  }

  private normalizarEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
