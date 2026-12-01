import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { ProductosModule } from './productos/productos.module';
import { ClientesModule } from './clientes/clientes.module';
import { FacturacionModule } from './facturacion/facturacion.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { VentasModule } from './ventas/ventas.module';
import { ExportModule } from './export/export.module';
import { ReservasModule } from './reservas/reservas.module';
import { ArchivosModule } from './common/archivos.module';
import { AnalistaModule } from './analista/analista.module';
import { getRequiredConfigSecret } from './common/security/config-secrets';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ArchivosModule,
    AnalistaModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.getOrThrow<string>('DB_HOST'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.getOrThrow<string>('DB_USER'),
        password: getRequiredConfigSecret(config, 'DB_PASSWORD'),
        database: config.getOrThrow<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    AuthModule,
    ProductosModule,
    ClientesModule,
    FacturacionModule,
    DashboardModule,
    VentasModule,
    ExportModule,
    ReservasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
