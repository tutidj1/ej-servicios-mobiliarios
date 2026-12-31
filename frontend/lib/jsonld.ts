import { OG_IMAGE, REDES, SITE_NAME, SITE_URL } from '@/lib/site';

// Datos estructurados (schema.org) compartidos por la home y las páginas de producto.
// Reglas: sin address (no se publica el domicilio), teléfono y horario (24 horas) los de la ficha de Google,
// areaServed solo Santa Fe (sumar localidades cuando estén confirmadas) y nada de Review/AggregateRating.

/** Serializa para <script type="application/ld+json"> sin permitir cerrar la etiqueta. */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export const NEGOCIO_ID = `${SITE_URL}/#negocio`;

export function negocioLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': NEGOCIO_ID,
    name: SITE_NAME,
    description:
      'Alquiler de enseres para fiestas: sillas, tablones, vajilla y mantelería para eventos en Santa Fe y alrededores cercanos.',
    url: SITE_URL,
    // Mismo número que figura en la ficha de Google (0342 506-8365)
    telephone: '+543425068365',
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59',
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Alquiler de enseres para fiestas',
      itemListElement: ['Alquiler de sillas', 'Alquiler de tablones y caballetes', 'Alquiler de vajilla, cubiertos y copas', 'Alquiler de mantelería', 'Alquiler de fraperas y hieleras'].map((nombre) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: nombre },
      })),
    },
    image: OG_IMAGE.url,
    // TODO(Tomás): sumar localidades (Santo Tomé, Recreo, etc.) solo cuando estén confirmadas.
    areaServed: { '@type': 'City', name: 'Santa Fe', containedInPlace: { '@type': 'Country', name: 'Argentina' } },
    sameAs: REDES,
  };
}

export function faqLd(preguntas: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: preguntas.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}
