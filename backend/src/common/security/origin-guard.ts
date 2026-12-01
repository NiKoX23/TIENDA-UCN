import type { NextFunction, Request, Response } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const SESSION_ISSUING_PATHS = new Set(['/auth/login', '/auth/register']);

function parseOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function createCookieOriginGuard(allowedOrigins: string[]) {
  const trustedOrigins = new Set(
    allowedOrigins
      .map((origin) => parseOrigin(origin.trim()))
      .filter((origin): origin is string => origin !== null),
  );

  return (req: Request, res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const originHeader = req.get('origin');
    const refererHeader = req.get('referer');
    const hasOriginSignal =
      originHeader !== undefined || refererHeader !== undefined;
    const origin =
      originHeader !== undefined
        ? parseOrigin(originHeader)
        : parseOrigin(refererHeader);
    const requestPath = req.path.replace(/\/+$/, '');
    const requiresOrigin =
      Boolean(req.cookies?.access_token) ||
      [...SESSION_ISSUING_PATHS].some((path) => requestPath.endsWith(path));

    if (hasOriginSignal) {
      if (origin && trustedOrigins.has(origin)) {
        next();
        return;
      }
    } else if (!requiresOrigin) {
      next();
      return;
    }

    res.status(403).json({ statusCode: 403, message: 'Origen no permitido' });
  };
}
