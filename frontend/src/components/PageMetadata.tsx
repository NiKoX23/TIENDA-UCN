import { useEffect } from 'react';
import { tiendaMetadata } from '../metadata';

interface PageMetadataProps {
  titulo?: string;
  descripcion?: string;
  rutaCanonica?: string;
  noIndex?: boolean;
}

export default function PageMetadata({ titulo, descripcion = tiendaMetadata.descripcion, rutaCanonica, noIndex }: PageMetadataProps) {
  const title = titulo ? `${titulo} | ${tiendaMetadata.nombre}` : tiendaMetadata.titulo;
  const publicUrl = import.meta.env.VITE_PUBLIC_URL || window.location.origin;
  const base = new URL(import.meta.env.BASE_URL, publicUrl).href;
  const canonical = rutaCanonica === undefined ? undefined : new URL(rutaCanonica, base).href;

  useEffect(() => {
    document.title = title;
    document.head.querySelector('meta[name="description"]')?.setAttribute('content', descripcion);
    document.head.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.head.querySelector('meta[property="og:description"]')?.setAttribute('content', descripcion);
    document.head.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical || base);
  }, [title, descripcion, canonical, base]);

  return (
    <>
      {canonical && <link rel="canonical" href={canonical} />}
      {noIndex && <meta name="robots" content="noindex" />}
    </>
  );
}
