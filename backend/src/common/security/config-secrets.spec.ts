import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import {
  getOptionalConfigSecret,
  getRequiredConfigSecret,
} from './config-secrets';

describe('config secrets', () => {
  it('prefers a mounted secret file and removes its trailing newline', () => {
    const directory = mkdtempSync(join(tmpdir(), 'tienda-secret-'));
    const secretPath = join(directory, 'jwt');
    writeFileSync(secretPath, 'file-secret\n');
    const config = {
      get: (name: string) =>
        name === 'JWT_SECRET_FILE'
          ? secretPath
          : name === 'JWT_SECRET'
            ? 'environment-secret'
            : undefined,
    } as unknown as ConfigService;

    try {
      expect(getOptionalConfigSecret(config, 'JWT_SECRET')).toBe('file-secret');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('falls back to the environment value and requires nonempty secrets', () => {
    const config = {
      get: (name: string) =>
        name === 'JWT_SECRET' ? 'environment-secret' : undefined,
    } as unknown as ConfigService;
    const missing = { get: () => undefined } as unknown as ConfigService;

    expect(getRequiredConfigSecret(config, 'JWT_SECRET')).toBe(
      'environment-secret',
    );
    expect(() => getRequiredConfigSecret(missing, 'JWT_SECRET')).toThrow(
      'JWT_SECRET es requerido',
    );
  });
});
