import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { VendedorBiblioteca } from '../../reservas/vendedor-biblioteca.entity';
import { Usuario } from '../usuario.entity';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  it('ignora el rol guardado en la base de datos y un token local', async () => {
    const usuario = {
      uid: 7,
      nombre: 'Admin de entorno',
      email: 'admin@example.com',
      esAdmin: true,
    } as Usuario;
    const usuarioRepository = {
      findOne: jest.fn(() => Promise.resolve(usuario)),
    };
    const vendedorRepository = {
      findOne: jest.fn(() => Promise.resolve(null)),
    };
    const config = {
      getOrThrow: jest.fn(() => 'jwt-secret'),
      get: jest.fn((key: string) => {
        if (key === 'JWT_SECRET') return 'jwt-secret';
        return key === 'ADMIN_EMAILS' ? 'ADMIN@example.com' : undefined;
      }),
    } as unknown as ConfigService;
    const strategy = new JwtStrategy(
      config,
      usuarioRepository as unknown as Repository<Usuario>,
      vendedorRepository as unknown as Repository<VendedorBiblioteca>,
    );

    await expect(
      strategy.validate({
        sub: usuario.uid,
        email: usuario.email,
        emailVerificadoGoogle: false,
      }),
    ).resolves.toMatchObject({ uid: usuario.uid, esAdmin: false });
  });

  it('autoriza al correo verificado que está en ADMIN_EMAILS aunque la base diga false', async () => {
    const usuario = {
      uid: 7,
      nombre: 'Admin de entorno',
      email: 'admin@example.com',
      esAdmin: false,
    } as Usuario;
    const usuarioRepository = {
      findOne: jest.fn(() => Promise.resolve(usuario)),
    };
    const vendedorRepository = {
      findOne: jest.fn(() => Promise.resolve(null)),
    };
    const config = {
      getOrThrow: jest.fn(() => 'jwt-secret'),
      get: jest.fn((key: string) => {
        if (key === 'JWT_SECRET') return 'jwt-secret';
        return key === 'ADMIN_EMAILS' ? ' ADMIN@example.com ' : undefined;
      }),
    } as unknown as ConfigService;
    const strategy = new JwtStrategy(
      config,
      usuarioRepository as unknown as Repository<Usuario>,
      vendedorRepository as unknown as Repository<VendedorBiblioteca>,
    );

    await expect(
      strategy.validate({
        sub: usuario.uid,
        email: usuario.email,
        emailVerificadoGoogle: true,
      }),
    ).resolves.toMatchObject({ uid: usuario.uid, esAdmin: true });
  });
});
