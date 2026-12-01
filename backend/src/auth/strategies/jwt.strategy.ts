import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from '../usuario.entity';
import { VendedorBiblioteca } from '../../reservas/vendedor-biblioteca.entity';
import { getRequiredConfigSecret } from '../../common/security/config-secrets';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private config: ConfigService,
    @InjectRepository(Usuario) private usuarioRepository: Repository<Usuario>,
    @InjectRepository(VendedorBiblioteca)
    private vendedorRepository: Repository<VendedorBiblioteca>,
  ) {
    super({
      jwtFromRequest: (req: Request) => {
        if (typeof req?.cookies?.access_token === 'string') {
          return req.cookies.access_token;
        }
        const authorization = req?.headers?.authorization;
        return authorization?.toLowerCase().startsWith('bearer ')
          ? authorization.slice(7).trim()
          : null;
      },
      ignoreExpiration: false,
      secretOrKey: getRequiredConfigSecret(config, 'JWT_SECRET'),
    });
  }

  async validate(payload: {
    sub: number;
    email?: string;
    emailVerificadoGoogle?: boolean;
  }) {
    const usuario = await this.usuarioRepository.findOne({
      where: { uid: payload.sub },
    });
    if (!usuario) return null;
    const esVendedor = Boolean(
      await this.vendedorRepository.findOne({
        where: { usuario: { uid: usuario.uid } },
        select: { idVendedor: true },
      }),
    );
    const email = payload.email?.trim().toLowerCase();
    const emailsAdmin = (this.config.get<string>('ADMIN_EMAILS', '') ?? '')
      .split(',')
      .map((valor) => valor.trim().toLowerCase())
      .filter(Boolean);

    return {
      uid: usuario.uid,
      nombre: usuario.nombre,
      email: email || usuario.email,
      esAdmin: Boolean(
        payload.emailVerificadoGoogle && email && emailsAdmin.includes(email),
      ),
      esVendedor,
    };
  }
}
