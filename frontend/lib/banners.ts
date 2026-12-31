// Banners de la web editables desde /admin (tabla `banners`). Si Supabase no responde se usan estos valores.
export interface Banner {
  clave: string;
  etiqueta: string;
  titulo: string | null;
  subtitulo: string | null;
  imagen_url: string;
  alt: string;
}

export const BANNERS_POR_DEFECTO: Record<string, Banner> = {
  hero: {
    clave: 'hero',
    etiqueta: 'Banner principal (inicio)',
    titulo: 'Exclusivo para vos',
    subtitulo: 'Llevamos, traemos y lavamos la vajilla. Vos solo disfrutá tu evento.',
    imagen_url: '/images/evento-jardin.jpg',
    alt: 'Mesas largas con mantel celeste, sillas blancas y centros de mesa en un jardín, con enseres alquilados para un evento en Santa Fe',
  },
  nosotros: {
    clave: 'nosotros',
    etiqueta: 'Imagen de "Nuestra historia"',
    titulo: null,
    subtitulo: null,
    imagen_url: '/images/evento-galeria.jpg',
    alt: 'Mesas redondas con mantel negro y sillas blancas en una galería con piso de madera, con vajilla y enseres alquilados para un evento',
  },
};

/** Imágenes que ya no existen (no eran de EJ). Si la tabla `banners` todavía las guarda, se usa la de respaldo. */
export const IMAGENES_RETIRADAS = ['/hero-banner.png', '/images/emprendimiento-familiar.jpg'];
