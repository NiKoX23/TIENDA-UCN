import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { GoogleOAuthStateStore } from './google-oauth-state.store';

describe('GoogleOAuthStateStore', () => {
  const metadata = {
    authorizationURL: 'https://accounts.google.com/o/oauth2/auth',
    tokenURL: 'https://oauth2.googleapis.com/token',
    clientID: 'test-client-id',
  };

  function createStore(secure = false) {
    const config = {
      get: jest.fn((_key: string, fallback: string) =>
        secure ? 'true' : fallback,
      ),
    } as unknown as ConfigService;
    return new GoogleOAuthStateStore(config);
  }

  it('vincula el parámetro state con una cookie HttpOnly', () => {
    const store = createStore(true);
    const cookie = jest.fn();
    const request = {
      res: { cookie } as unknown as Response,
    } as Request;
    let savedState: string | undefined;

    store.store(request, metadata, (error, state) => {
      expect(error).toBeNull();
      savedState = state;
    });

    expect(savedState).toMatch(/^[a-f0-9]{64}$/);
    expect(cookie).toHaveBeenCalledWith(
      'google_oauth_state',
      savedState,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
      }),
    );
  });

  it('acepta solo el estado almacenado en la cookie y luego la limpia', () => {
    const store = createStore();
    const clearCookie = jest.fn();
    const request = {
      cookies: { google_oauth_state: 'expected-state' },
      res: { clearCookie } as unknown as Response,
    } as Request;
    const verify = jest.fn();

    store.verify(request, 'expected-state', metadata, verify);
    expect(verify).toHaveBeenCalledWith(null, true, undefined);
    expect(clearCookie).toHaveBeenCalledWith(
      'google_oauth_state',
      expect.objectContaining({ path: '/', secure: false }),
    );

    const invalidRequest = {
      cookies: { google_oauth_state: 'expected-state' },
      res: { clearCookie: jest.fn() } as unknown as Response,
    } as Request;
    const reject = jest.fn();
    store.verify(invalidRequest, 'attacker-state', metadata, reject);

    expect(reject).toHaveBeenCalledWith(null, false, undefined);
  });
});
