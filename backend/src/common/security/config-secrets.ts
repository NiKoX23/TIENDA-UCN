import { readFileSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';

function readSecretFile(path: string): string {
  return readFileSync(path, 'utf8').replace(/\r?\n$/, '');
}

export function getOptionalConfigSecret(
  config: ConfigService,
  name: string,
): string | undefined {
  const filePath = config.get<string>(`${name}_FILE`);
  if (filePath) return readSecretFile(filePath);
  return config.get<string>(name);
}

export function getRequiredConfigSecret(
  config: ConfigService,
  name: string,
): string {
  const secret = getOptionalConfigSecret(config, name);
  if (!secret) {
    throw new Error(`${name} es requerido; configura ${name} o ${name}_FILE.`);
  }
  return secret;
}

export function getOptionalEnvironmentSecret(name: string): string | undefined {
  const filePath = process.env[`${name}_FILE`];
  if (filePath) return readSecretFile(filePath);
  return process.env[name];
}

export function getRequiredEnvironmentSecret(name: string): string {
  const secret = getOptionalEnvironmentSecret(name);
  if (!secret) {
    throw new Error(`${name} es requerido; configura ${name} o ${name}_FILE.`);
  }
  return secret;
}
