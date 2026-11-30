const base = import.meta.env.BASE_URL;

export function imagenProducto(url: string) {
  if (base !== '/' && url.startsWith('/') && !url.startsWith('//') && !url.startsWith(base)) {
    return `${base}${url.slice(1)}`;
  }

  return url;
}
