import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  StreamableFile,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Client } from 'minio';
import { getOptionalEnvironmentSecret } from '../common/security/config-secrets';

export const LIMITE_IMAGEN = 5 * 1024 * 1024;
const formatos = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function extensionImagen(buffer: Buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buffer.length >= 16 && buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP' &&
      ['VP8 ', 'VP8L', 'VP8X'].includes(buffer.toString('ascii', 12, 16))) return 'webp';
}

function codigoError(error: unknown) {
  return error instanceof Error && 'code' in error ? error.code : undefined;
}

@Injectable()
export class ImagenesProductoService {
  private readonly logger = new Logger(ImagenesProductoService.name);
  private cliente?: Client;
  private readonly bucket = process.env.MINIO_BUCKET || 'productos';

  private obtenerCliente() {
    if (this.cliente) return this.cliente;
    const MINIO_ENDPOINT = process.env.MINIO_ENDPOINT;
    const MINIO_ACCESS_KEY = getOptionalEnvironmentSecret('MINIO_ACCESS_KEY');
    const MINIO_SECRET_KEY = getOptionalEnvironmentSecret('MINIO_SECRET_KEY');
    if (!MINIO_ENDPOINT || !MINIO_ACCESS_KEY || !MINIO_SECRET_KEY) {
      throw new ServiceUnavailableException('El almacenamiento de imágenes no está configurado.');
    }
    const endpoint = new URL(MINIO_ENDPOINT);
    this.cliente = new Client({
      endPoint: endpoint.hostname,
      port: endpoint.port ? Number(endpoint.port) : undefined,
      useSSL: endpoint.protocol === 'https:',
      accessKey: MINIO_ACCESS_KEY,
      secretKey: MINIO_SECRET_KEY,
      region: 'us-east-1',
    });
    return this.cliente;
  }

  async guardar(buffer: Buffer) {
    const extension = extensionImagen(buffer);
    if (!extension) throw new BadRequestException('Selecciona una imagen JPG, PNG o WebP válida.');
    const clave = `${randomUUID()}.${extension}`;
    try {
      const cliente = this.obtenerCliente();
      if (process.env.MINIO_CREATE_BUCKET === 'true' && !(await cliente.bucketExists(this.bucket))) {
        try {
          await cliente.makeBucket(this.bucket);
        } catch (error) {
          if (codigoError(error) !== 'BucketAlreadyOwnedByYou') throw error;
        }
      }
      await cliente.putObject(this.bucket, clave, buffer, buffer.length, {
        'Content-Type': formatos[extension],
      });
      return clave;
    } catch (error) {
      this.logger.warn(`Error al guardar imagen en MinIO: ${codigoError(error) ?? 'sin código'}`);
      throw new ServiceUnavailableException('No se pudo guardar la imagen del producto.');
    }
  }

  async eliminar(clave: string) {
    try {
      await this.obtenerCliente().removeObject(this.bucket, clave);
    } catch {
      this.logger.warn(`No se pudo retirar de MinIO la imagen ${clave}.`);
    }
  }

  async obtener(clave: string) {
    const extension = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|png|webp)$/.exec(clave)?.[1] as keyof typeof formatos | undefined;
    if (!extension) throw new NotFoundException('Imagen no encontrada.');
    try {
      const stream = await this.obtenerCliente().getObject(this.bucket, clave);
      return new StreamableFile(stream, { type: formatos[extension] });
    } catch (error) {
      if (['NoSuchKey', 'NotFound'].includes(String(codigoError(error)))) {
        throw new NotFoundException('Imagen no encontrada.');
      }
      throw new ServiceUnavailableException('No se pudo obtener la imagen del producto.');
    }
  }
}
