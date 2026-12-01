import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import type OAuth2Strategy = require('passport-oauth2');
import { ConfigService } from '@nestjs/config';

const STATE_COOKIE = 'google_oauth_state';
const STATE_COOKIE_MAX_AGE = 10 * 60 * 1000;

export class GoogleOAuthStateStore implements OAuth2Strategy.StateStore {
  constructor(private readonly config: ConfigService) {}

  store(req: Request, callback: OAuth2Strategy.StateStoreStoreCallback): void;
  store(
    req: Request,
    meta: OAuth2Strategy.Metadata,
    callback: OAuth2Strategy.StateStoreStoreCallback,
  ): void;
  store(
    req: Request,
    metaOrCallback:
      OAuth2Strategy.Metadata | OAuth2Strategy.StateStoreStoreCallback,
    maybeCallback?: OAuth2Strategy.StateStoreStoreCallback,
  ): void {
    const callback =
      typeof metaOrCallback === 'function' ? metaOrCallback : maybeCallback;
    const response = this.response(req);
    if (!callback || !response) {
      callback?.(new Error('No se pudo iniciar el estado OAuth'), undefined);
      return;
    }

    const state = randomBytes(32).toString('hex');
    response.cookie(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.cookieSecure(),
      path: '/',
      maxAge: STATE_COOKIE_MAX_AGE,
    });
    callback(null, state);
  }

  verify(
    req: Request,
    state: string,
    callback: OAuth2Strategy.StateStoreVerifyCallback,
  ): void;
  verify(
    req: Request,
    state: string,
    meta: OAuth2Strategy.Metadata,
    callback: OAuth2Strategy.StateStoreVerifyCallback,
  ): void;
  verify(
    req: Request,
    state: string,
    metaOrCallback:
      OAuth2Strategy.Metadata | OAuth2Strategy.StateStoreVerifyCallback,
    maybeCallback?: OAuth2Strategy.StateStoreVerifyCallback,
  ): void {
    const callback =
      typeof metaOrCallback === 'function' ? metaOrCallback : maybeCallback;
    const response = this.response(req);
    if (!callback || !response) {
      callback?.(
        new Error('No se pudo verificar el estado OAuth'),
        false,
        undefined,
      );
      return;
    }

    const expectedState = req.cookies?.[STATE_COOKIE];
    const providedState = typeof state === 'string' ? state : '';
    const valid =
      typeof expectedState === 'string' &&
      expectedState.length > 0 &&
      expectedState.length === providedState.length &&
      timingSafeEqual(Buffer.from(expectedState), Buffer.from(providedState));

    response.clearCookie(STATE_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.cookieSecure(),
      path: '/',
    });
    callback(null, valid, undefined);
  }

  private response(req: Request): Response | undefined {
    return (req as Request & { res?: Response }).res;
  }

  private cookieSecure(): boolean {
    return (
      this.config.get<string>('COOKIE_SECURE', 'false').trim().toLowerCase() ===
      'true'
    );
  }
}
