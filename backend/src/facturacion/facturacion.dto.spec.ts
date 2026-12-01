import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ArgumentMetadata } from '@nestjs/common';
import { CrearCompraDto } from './facturacion.dto';

describe('CrearCompraDto', () => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    transformOptions: { enableImplicitConversion: false },
  });
  const metadata: ArgumentMetadata = {
    type: 'body',
    metatype: CrearCompraDto,
  };

  it('acepta líneas válidas con cantidades dentro del límite', async () => {
    await expect(
      pipe.transform(
        { lineas: [{ idVariante: 12, cantidad: 1000 }] },
        metadata,
      ),
    ).resolves.toMatchObject({
      metodoPago: 'pendiente',
      lineas: [{ idVariante: 12, cantidad: 1000 }],
    });
  });

  it('rechaza carrito vacío y líneas con cantidades inválidas', async () => {
    await expect(
      pipe.transform({}, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform({ lineas: [] }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform(
        { lineas: [{ idVariante: 12, cantidad: 0 }] },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform(
        { lineas: [{ idVariante: 12, cantidad: 1001 }] },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza campos no declarados en la compra y en sus líneas', async () => {
    await expect(
      pipe.transform(
        {
          lineas: [{ idVariante: 12, cantidad: 1 }],
          uid: 99,
        },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform(
        {
          lineas: [{ idVariante: 12, cantidad: 1, precio: 1 }],
        },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza más de 50 líneas', async () => {
    await expect(
      pipe.transform(
        {
          lineas: Array.from({ length: 51 }, (_, index) => ({
            idVariante: index + 1,
            cantidad: 1,
          })),
        },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
