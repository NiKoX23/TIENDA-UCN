import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Usuario } from './usuario.entity';
import { RolPendiente } from './rol-pendiente.entity';
import { GoogleStrategy } from './strategies/google.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { OptionalJwtAuthGuard } from './guards/jwt-auth.guard';
import { VendedorBiblioteca } from '../reservas/vendedor-biblioteca.entity';
import { AuthAttemptLimiter } from './auth-attempt-limiter';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import {
  getOptionalEnvironmentSecret,
  getRequiredConfigSecret,
} from '../common/security/config-secrets';

const googleProviders =
  process.env.GOOGLE_CLIENT_ID &&
  getOptionalEnvironmentSecret('GOOGLE_CLIENT_SECRET')
    ? [GoogleStrategy]
    : [];

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Usuario, RolPendiente, VendedorBiblioteca]),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: getRequiredConfigSecret(config, 'JWT_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_EXPIRES_IN', '1d') as NonNullable<
            JwtModuleOptions['signOptions']
          >['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthAttemptLimiter,
    GoogleAuthGuard,
    JwtStrategy,
    OptionalJwtAuthGuard,
    ...googleProviders,
  ],
  exports: [AuthService],
})
export class AuthModule {}
