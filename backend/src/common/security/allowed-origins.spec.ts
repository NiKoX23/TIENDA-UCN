import {
  parseAllowedOrigins,
  parseFrontendOrigin,
} from './allowed-origins';

describe('parseAllowedOrigins', () => {
  it('uses the origin of FRONTEND_URL while allowing a public path prefix', () => {
    expect(
      parseFrontendOrigin('https://tienda.example.com/fasol/tienda-ucn/'),
    ).toBe('https://tienda.example.com');
  });

  it('rejects invalid FRONTEND_URL values', () => {
    expect(() => parseFrontendOrigin('not-a-url')).toThrow(
      'FRONTEND_URL debe ser una URL absoluta HTTP(S).',
    );
    expect(() =>
      parseFrontendOrigin('https://tienda.example.com/?token=secret'),
    ).toThrow('FRONTEND_URL debe ser una URL HTTP(S)');
  });

  it('normalizes and deduplicates comma-separated origins', () => {
    expect(
      parseAllowedOrigins([
        ' https://tienda.example.com/ ,http://localhost:5173',
        'https://tienda.example.com',
      ]),
    ).toEqual(['https://tienda.example.com', 'http://localhost:5173']);
  });

  it('rejects wildcard, malformed and non-origin URLs', () => {
    for (const value of [
      '*',
      'ftp://tienda.example.com',
      'https://shop.test/path',
    ]) {
      expect(() => parseAllowedOrigins([value])).toThrow(
        'Origen CORS inválido',
      );
    }
  });

  it('requires HTTPS in production and at least one configured origin', () => {
    expect(() => parseAllowedOrigins(['http://localhost:5173'], true)).toThrow(
      'deben usar HTTPS',
    );
    expect(() => parseAllowedOrigins(['', undefined])).toThrow(
      'Configura al menos un origen',
    );
  });
});
