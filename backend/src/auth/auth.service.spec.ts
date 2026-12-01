import { jest } from '@jest/globals';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { HorarioVenta } from '../reservas/horario-venta.entity';
import { VendedorBiblioteca } from '../reservas/vendedor-biblioteca.entity';
import { Usuario } from './usuario.entity';
import { RolPendiente } from './rol-pendiente.entity';
import { AuthService } from './auth.service';

function crearServicio(
  usuario: Usuario,
  vendedor: VendedorBiblioteca | null,
  adminsConfigurados = '',
) {
  const consulta = {
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(() => Promise.resolve([[usuario], 1])),
  };
  const usuarioRepository = {
    find: jest.fn(() => Promise.resolve([usuario])),
    findOne: jest.fn(() => Promise.resolve(usuario)),
    save: jest.fn((valor: Usuario) => Promise.resolve(valor)),
    createQueryBuilder: jest.fn(() => consulta),
  };
  const vendedorRepository = {
    find: jest.fn(() => Promise.resolve([])),
    findOne: jest.fn(() => Promise.resolve(vendedor)),
    create: jest.fn(
      (valor: Partial<VendedorBiblioteca>) => valor as VendedorBiblioteca,
    ),
    save: jest.fn((valor: VendedorBiblioteca) => Promise.resolve(valor)),
    delete: jest.fn(() => Promise.resolve({ affected: 1 })),
  };
  const horarioRepository = {
    delete: jest.fn(() => Promise.resolve({ affected: 2 })),
  };
  const manager = {
    query: jest.fn(() => Promise.resolve([])),
    getRepository: jest.fn((entity: unknown) => {
      if (entity === Usuario) return usuarioRepository;
      if (entity === VendedorBiblioteca) return vendedorRepository;
      if (entity === HorarioVenta) return horarioRepository;
      throw new Error('Repositorio inesperado');
    }),
    findOneBy: jest.fn(() => Promise.resolve(null)),
    update: jest.fn(() => Promise.resolve({ affected: 1 })),
    upsert: jest.fn(() => Promise.resolve({ identifiers: [], generatedMaps: [], raw: [] })),
    delete: jest.fn(() => Promise.resolve({ affected: 0 })),
  };
  Object.assign(usuarioRepository, {
    manager: {
      transaction: jest.fn(
        (operation: (transactionManager: typeof manager) => Promise<unknown>) =>
          operation(manager),
      ),
    },
  });
  const transaction = jest.fn(
    (operation: (transactionManager: typeof manager) => Promise<unknown>) =>
      operation(manager),
  );
  const dataSource = {
    transaction,
  } as unknown as DataSource;
  const config = {
    get: jest.fn(
      (_key: string, fallback: string) => adminsConfigurados || fallback,
    ),
  } as unknown as ConfigService;
  const service = new AuthService(
    usuarioRepository as unknown as Repository<Usuario>,
    vendedorRepository as unknown as Repository<VendedorBiblioteca>,
    {} as JwtService,
    config,
    dataSource,
  );

  return {
    service,
    usuarioRepository,
    vendedorRepository,
    horarioRepository,
    manager,
    dataSource,
    transaction,
  };
}

describe('AuthService cambiarRolAdmin', () => {
  const usuarioBase = (): Usuario =>
    ({
      uid: 10,
      nombre: 'Usuario de prueba',
      email: 'usuario@example.com',
      esAdmin: false,
    }) as Usuario;

  it('asigna vendedor y quita el rol administrador en una operación', async () => {
    const usuario = { ...usuarioBase(), esAdmin: true };
    const { service, vendedorRepository, usuarioRepository } = crearServicio(
      usuario,
      null,
    );

    await expect(
      service.cambiarRolAdmin(1, usuario.uid, 'vendedor'),
    ).resolves.toMatchObject({
      uid: usuario.uid,
      role: 'vendedor',
      esAdmin: false,
      esVendedor: true,
    });

    expect(vendedorRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: usuario.nombre, usuario }),
    );
    expect(usuarioRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ esAdmin: false }),
    );
  });

  it('quita el rol vendedor y sus horarios al cambiar a usuario', async () => {
    const usuario = usuarioBase();
    const vendedor = {
      idVendedor: 22,
      usuario,
    } as VendedorBiblioteca;
    const { service, vendedorRepository, horarioRepository } = crearServicio(
      usuario,
      vendedor,
    );

    await expect(
      service.cambiarRolAdmin(1, usuario.uid, 'usuario'),
    ).resolves.toMatchObject({
      uid: usuario.uid,
      role: 'usuario',
      esAdmin: false,
      esVendedor: false,
    });

    expect(horarioRepository.delete).toHaveBeenCalledWith({ idVendedor: 22 });
    expect(vendedorRepository.delete).toHaveBeenCalledWith({
      idVendedor: 22,
    });
  });

  it('impide quitar el rol al correo configurado como administrador', async () => {
    const usuario = {
      ...usuarioBase(),
      email: ' ADMIN@example.com ',
      googleId: 'google-10',
    };
    const { service, transaction, usuarioRepository } = crearServicio(
      usuario,
      null,
      'admin@example.com',
    );

    await expect(
      service.cambiarRolAdmin(1, usuario.uid, 'usuario'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(transaction.mock.calls).toHaveLength(1);
    expect(usuarioRepository.save).not.toHaveBeenCalled();
  });

  it('no asigna admin a una cuenta local aunque su correo esté configurado', async () => {
    const usuario = {
      ...usuarioBase(),
      email: 'admin@example.com',
      googleId: null,
    };
    const { service, usuarioRepository } = crearServicio(
      usuario,
      null,
      'admin@example.com',
    );

    await expect(
      service.cambiarRolAdmin(1, usuario.uid, 'admin'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(usuarioRepository.save).not.toHaveBeenCalled();
  });

  it('filtra el rol admin solo a cuentas con Google vinculado', async () => {
    const usuario = {
      ...usuarioBase(),
      email: 'admin@example.com',
      googleId: null,
    };
    const { service, usuarioRepository } = crearServicio(
      usuario,
      null,
      'admin@example.com',
    );

    await service.listarUsuarios({ page: 1, limit: 10, rol: 'admin' });

    const consulta = usuarioRepository.createQueryBuilder.mock.results[0].value;
    expect(consulta.andWhere).toHaveBeenCalledWith(
      '(LOWER(u.email) IN (:...emailsAdmin) AND u.googleId IS NOT NULL)',
      { emailsAdmin: ['admin@example.com'] },
    );
  });

  it('impide asignar administrador a un correo ajeno a ADMIN_EMAILS', async () => {
    const usuario = usuarioBase();
    const { service, transaction, usuarioRepository } = crearServicio(
      usuario,
      null,
    );

    await expect(
      service.cambiarRolAdmin(1, usuario.uid, 'admin'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(usuarioRepository.save).not.toHaveBeenCalled();
  });

  it('deja pendiente un administrador hasta que verifique Google', async () => {
    const usuario = usuarioBase();
    const { service, manager, usuarioRepository } = crearServicio(
      usuario,
      null,
      'admin@example.com',
    );

    await expect(
      service.precargarUsuario(1, 'admin@example.com', true),
    ).resolves.toEqual({
      estado: 'pendiente',
      email: 'admin@example.com',
      esAdmin: true,
    });

    expect(manager.upsert).toHaveBeenCalledWith(
      RolPendiente,
      { email: 'admin@example.com', esAdmin: true, codigoHash: null },
      ['email'],
    );
    expect(usuarioRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza precargar admin si el correo no está permitido', async () => {
    const { service, manager } = crearServicio(usuarioBase(), null);

    await expect(
      service.precargarUsuario(1, 'outside@example.com', true),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(manager.upsert).not.toHaveBeenCalled();
  });
});

describe('AuthService asignación del rol administrador', () => {
  it('no muestra como administrador una cuenta local con correo configurado', async () => {
    const usuario = {
      uid: 15,
      nombre: 'Admin sin verificar',
      email: 'admin@example.com',
      googleId: null,
      proveedorAuth: 'local',
      esAdmin: false,
    } as Usuario;
    const { service } = crearServicio(usuario, null, 'admin@example.com');

    await expect(service.listarUsuarios()).resolves.toEqual([
      expect.objectContaining({ esAdmin: false }),
    ]);
  });

  it('mantiene admin para una cuenta configurada vinculada con Google', async () => {
    const usuario = {
      uid: 16,
      nombre: 'Admin verificado',
      email: 'admin@example.com',
      googleId: 'google-16',
      proveedorAuth: 'google',
      esAdmin: false,
    } as Usuario;
    const { service } = crearServicio(usuario, null, 'admin@example.com');

    await expect(service.listarUsuarios()).resolves.toEqual([
      expect.objectContaining({ esAdmin: true }),
    ]);
  });

  it('no asigna administrador durante el registro aunque el correo esté configurado', async () => {
    const usuarioRepository = {
      manager: undefined as unknown,
    };
    const usuarios = {
      existsBy: jest.fn(() => Promise.resolve(false)),
      create: jest.fn((datos: Partial<Usuario>) => ({ uid: 15, ...datos })),
      save: jest.fn((usuario: Usuario) => Promise.resolve(usuario)),
    };
    const manager = {
      query: jest.fn(() => Promise.resolve([])),
      getRepository: jest.fn(() => usuarios),
      findOneBy: jest.fn(() => Promise.resolve(null)),
      delete: jest.fn(() => Promise.resolve({ affected: 0 })),
    };
    usuarioRepository.manager = {
      transaction: jest.fn(
        (operation: (transactionManager: typeof manager) => Promise<unknown>) =>
          operation(manager),
      ),
    };
    const vendedorRepository = {
      findOne: jest.fn(() => Promise.resolve(null)),
    };
    const jwtService = { sign: jest.fn(() => 'token') };
    const config = {
      get: jest.fn((_key: string, fallback: string) =>
        _key === 'ADMIN_EMAILS' ? 'admin@example.com' : fallback,
      ),
    } as unknown as ConfigService;
    const service = new AuthService(
      usuarioRepository as unknown as Repository<Usuario>,
      vendedorRepository as unknown as Repository<VendedorBiblioteca>,
      jwtService as unknown as JwtService,
      config,
      {} as DataSource,
    );

    const resultado = await service.register({
      nombre: 'Admin',
      email: 'admin@example.com',
      password: 'password-segura',
    });

    expect(usuarios.save).toHaveBeenCalledWith(
      expect.objectContaining({ esAdmin: false }),
    );
    expect(resultado.usuario.esAdmin).toBe(false);
  });

  it('rechaza el inicio con Google si el correo no está verificado', async () => {
    const usuario = {
      uid: 15,
      nombre: 'Usuario de prueba',
      email: 'admin@example.com',
      esAdmin: false,
    } as Usuario;
    const { service, usuarioRepository } = crearServicio(usuario, null);

    await expect(
      service.loginConGoogle({
        googleId: 'google-15',
        nombre: usuario.nombre,
        email: usuario.email,
        emailVerificado: false,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(usuarioRepository.findOne).not.toHaveBeenCalled();
  });

  it('asigna el rol configurado solo tras verificar el correo con Google', async () => {
    const usuario = {
      uid: 15,
      nombre: 'Admin',
      email: 'admin@example.com',
      googleId: null,
      proveedorAuth: 'local',
      esAdmin: false,
    } as Usuario;
    const usuarioRepository = {
      manager: undefined as unknown,
    };
    const usuarios = {
      findOneBy: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(usuario),
      create: jest.fn((datos: Partial<Usuario>) => datos as Usuario),
      save: jest.fn((valor: Usuario) => Promise.resolve(valor)),
    };
    const manager = {
      query: jest.fn(() => Promise.resolve([])),
      getRepository: jest.fn(() => usuarios),
      findOneBy: jest.fn(() => Promise.resolve(null)),
      delete: jest.fn(() => Promise.resolve({ affected: 0 })),
    };
    usuarioRepository.manager = {
      transaction: jest.fn(
        (operation: (transactionManager: typeof manager) => Promise<unknown>) =>
          operation(manager),
      ),
    };
    const vendedorRepository = {
      findOne: jest.fn(() => Promise.resolve(null)),
    };
    const jwtService = { sign: jest.fn(() => 'token') };
    const config = {
      get: jest.fn((_key: string, fallback: string) =>
        _key === 'ADMIN_EMAILS' ? 'admin@example.com' : fallback,
      ),
    } as unknown as ConfigService;
    const service = new AuthService(
      usuarioRepository as unknown as Repository<Usuario>,
      vendedorRepository as unknown as Repository<VendedorBiblioteca>,
      jwtService as unknown as JwtService,
      config,
      {} as DataSource,
    );

    const resultado = await service.loginConGoogle({
      googleId: 'google-15',
      nombre: usuario.nombre,
      email: usuario.email,
      emailVerificado: true,
    });

    expect(usuarios.save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        googleId: 'google-15',
        proveedorAuth: 'google',
        esAdmin: true,
      }),
    );
    expect(resultado.usuario.esAdmin).toBe(true);
  });
});
