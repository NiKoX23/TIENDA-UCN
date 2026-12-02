import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { CustomOrigin } from '@nestjs/common/interfaces/external/cors-options.interface';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import {
  parseAllowedOrigins,
  parseFrontendOrigin,
} from './common/security/allowed-origins';
import { createCookieOriginGuard } from './common/security/origin-guard';

async function bootstrap() {
  const allowedOrigins = parseAllowedOrigins(
    [
      process.env.CORS_ORIGIN,
      parseFrontendOrigin(process.env.FRONTEND_URL),
    ],
    process.env.NODE_ENV === 'production',
  );

  if (
    process.env.NODE_ENV === 'production' &&
    process.env.COOKIE_SECURE?.trim().toLowerCase() !== 'true'
  ) {
    throw new Error(
      'COOKIE_SECURE=true es obligatorio cuando NODE_ENV=production',
    );
  }

  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.use(cookieParser());
  app.use(createCookieOriginGuard(allowedOrigins));

  const corsOrigin: CustomOrigin = (origin, callback) => {
    callback(null, origin !== undefined && allowedOrigins.includes(origin));
  };
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });

  const port = Number(process.env.BACKEND_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `BACKEND_PORT debe ser un puerto TCP válido: ${process.env.BACKEND_PORT}`,
    );
  }

  await app.listen(port, '0.0.0.0');
}
void bootstrap();
