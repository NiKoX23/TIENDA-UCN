export function parseFrontendOrigin(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('FRONTEND_URL debe ser una URL absoluta HTTP(S).');
  }

  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'FRONTEND_URL debe ser una URL HTTP(S) sin credenciales, parámetros ni fragmento.',
    );
  }

  return url.origin;
}

export function parseAllowedOrigins(
  values: Array<string | undefined>,
  requireHttps = false,
): string[] {
  const origins = new Set<string>();

  for (const value of values) {
    for (const candidate of (value ?? '').split(',')) {
      const trimmed = candidate.trim();
      if (!trimmed) continue;

      let url: URL;
      try {
        url = new URL(trimmed);
      } catch {
        throw new Error(`Origen CORS inválido: ${trimmed}`);
      }

      if (
        !['http:', 'https:'].includes(url.protocol) ||
        !url.hostname ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      ) {
        throw new Error(`Origen CORS inválido: ${trimmed}`);
      }
      if (requireHttps && url.protocol !== 'https:') {
        throw new Error('En producción los orígenes CORS deben usar HTTPS.');
      }

      origins.add(url.origin);
    }
  }

  if (origins.size === 0) {
    throw new Error(
      'Configura al menos un origen en CORS_ORIGIN o FRONTEND_URL.',
    );
  }
  return [...origins];
}
