// Páginas de producto (auditoría SEO, Tanda 2 / T2).
// Los textos son BORRADORES: Tomás tiene que confirmar medidas, materiales y cantidades de
// referencia antes de publicar. Lo que no está confirmado lleva un TODO(Tomás) y no se muestra.
// Regla: nunca prometer stock (todo "sujeto a disponibilidad").

export interface PreguntaFrecuente {
  question: string;
  answer: string;
}

export interface PaginaProducto {
  slug: string;
  /** ≤ 60 caracteres, ya incluye "| EJ" */
  title: string;
  /** ≤ 155 caracteres */
  description: string;
  h1: string;
  /** Nombre corto para menús y enlaces */
  nombreCorto: string;
  /** Nombre más corto para el menú de arriba (por defecto, nombreCorto) */
  nombreMenu?: string;
  /** Fecha de la última edición del contenido (se usa como lastmod en el sitemap) */
  actualizado: string;
  intro: string;
  incluye: string[];
  referencia: string[];
  entrega: string[];
  preguntas: PreguntaFrecuente[];
  mensajeWhatsapp: string;
  /** Qué productos del catálogo (Supabase) se muestran como fotos reales en la página */
  filtroFotos: { categorias?: string[]; nombreIncluye?: string[] };
  /** Título de la sección de fotos (por defecto "Lo que te llevamos") */
  tituloFotos?: string;
  /** Texto que se suma al nombre del producto en el alt de las fotos (por defecto "en alquiler en Santa Fe") */
  sufijoAlt?: string;
  /** Título del bloque "referencia" (por defecto "Cantidades de referencia") */
  tituloReferencia?: string;
}

const ENTREGA_COMUN = [
  'Te llevamos y retiramos el pedido en el lugar del evento: salón, quinta o casa.',
  'Flete opcional: lo llevamos y lo retiramos en tu domicilio, o si preferís podés retirar el pedido vos.',
  'Al terminar el evento hacemos el conteo de todo lo alquilado. Si algo se rompe o se pierde, se cobra el valor de reposición del producto.',
];

export const paginasProducto: PaginaProducto[] = [
  {
    slug: 'alquiler-de-sillas-santa-fe',
    title: 'Alquiler de sillas y enseres para fiestas en Santa Fe | EJ',
    description:
      'Alquilá sillas y enseres para casamientos, cumpleaños y 15 años en Santa Fe. Te las llevamos y las retiramos. Pedí tu cotización por WhatsApp.',
    h1: 'Alquiler de sillas y enseres para eventos en Santa Fe',
    nombreCorto: 'Sillas',
    actualizado: '2026-11-06',
    intro:
      'Si estás organizando un casamiento, un cumpleaños de 15 o una reunión familiar en Santa Fe, te alquilamos las sillas y te las llevamos al lugar. Vos nos decís cuántos invitados esperás y preparamos el pedido con vos.',
    incluye: [
      'Sillas blancas de plástico reforzado, apilables y cómodas.',
      'Las podés combinar en el mismo pedido con tablones, caballetes, vajilla y mantelería.',
      'Contrato de alquiler por escrito con el detalle de lo que se entrega.',
      'Fundas para sillas: sumá fundas blancas a tus sillas para darle otro aire a tu evento. Consultá disponibilidad para tu fecha por WhatsApp.',
      // Tomás (2026-11-06): color blanco confirmado; las medidas de la silla no se publican.
    ],
    referencia: [
      'Como referencia, se calcula una silla por invitado. Si vas a tener mesa dulce o un sector de estar, sumá algunas más.',
      'Las cantidades están sujetas a disponibilidad para la fecha de tu evento: consultanos con tiempo, sobre todo en temporada de fiestas.',
    ],
    entrega: ENTREGA_COMUN,
    preguntas: [
      {
        question: '¿Cuántas sillas puedo alquilar?',
        answer:
          'Desde unas pocas hasta las que necesite tu evento. La cantidad final depende de la disponibilidad para la fecha, por eso conviene consultar por WhatsApp apenas tengas el día confirmado.',
      },
      {
        question: '¿Puedo pedir sillas y mesas juntas?',
        answer:
          'Sí. En el mismo pedido podés sumar tablones con caballetes, vajilla y mantelería, y te llevamos todo junto.',
      },
      {
        question: '¿Qué pasa si se rompe una silla durante el evento?',
        answer:
          'Al retirar hacemos el conteo de lo alquilado. Si una silla se rompe o falta, se cobra el valor de reposición del producto.',
      },
    ],
    mensajeWhatsapp:
      'Hola! Quiero consultar por el alquiler de sillas para un evento en Santa Fe. Fecha: ... Cantidad de invitados: ...',
    filtroFotos: { nombreIncluye: ['silla'] },
  },
  {
    slug: 'alquiler-de-vajilla-santa-fe',
    title: 'Alquiler de vajilla y enseres para fiestas en Santa Fe | EJ',
    description:
      'Alquiler de vajilla y enseres en Santa Fe: platos, cubiertos, copas y mantelería lavados y listos, con entrega y retiro. Cotizá por WhatsApp.',
    h1: 'Alquiler de vajilla y enseres para eventos en Santa Fe',
    nombreCorto: 'Vajilla',
    actualizado: '2026-11-06',
    intro:
      'Te alquilamos la vajilla y los enseres completos para que la mesa de tu evento quede prolija sin tener que comprar nada ni lavar nada después. La recibís limpia y lista para usar, y cuando termina la fiesta la retiramos y la lavamos nosotros.',
    incluye: [
      'Vajilla de loza blanca: plato principal, plato de postre, taza de té con platillo, tetera y azucarera.',
      'Cubiertos de acero inoxidable: cuchillo y tenedor de mesa, cuchara de postre, tenedor de postre y cucharita de té.',
      'Copas de vino o agua y copas de champagne para el brindis.',
      'Mantelería blanca o negra y servilletas de tela.',
      'Accesorios de servicio: bandejas, ensaladera, compotera, frasco dispenser, frapera y hielera.',
    ],
    referencia: [
      'Como referencia, se calcula un juego de plato, cubiertos y copa por invitado, más lo que haga falta para la mesa dulce.',
      'Podés alquilar solo algunas piezas: no hay cantidad mínima. Todo queda sujeto a disponibilidad para la fecha.',
    ],
    entrega: [
      'No tenés que lavar nada: retiramos la vajilla y la mantelería usadas y las lavamos en nuestras instalaciones.',
      ...ENTREGA_COMUN,
    ],
    preguntas: [
      {
        question: '¿Tengo que devolver la vajilla lavada?',
        answer:
          'No. Retirás o recibís la vajilla limpia y la devolvés tal como quedó después del evento; el lavado lo hacemos nosotros.',
      },
      {
        question: '¿Puedo alquilar solo copas o solo cubiertos?',
        answer:
          'Sí. No hay cantidad mínima: podés pedir solo las piezas que te falten para completar tu mesa.',
      },
      {
        question: '¿Qué pasa si se rompe un plato o una copa?',
        answer:
          'Al finalizar el evento contamos todo lo alquilado. Si algo se rompe o se pierde, se cobra el valor de reposición de esa pieza.',
      },
    ],
    mensajeWhatsapp:
      'Hola! Quiero consultar por el alquiler de vajilla para un evento en Santa Fe. Fecha: ... Cantidad de invitados: ...',
    // Misma lista que la pestaña Vajilla del catálogo de la home
    filtroFotos: { categorias: ['vajilla', 'cubiertos', 'cristaleria'], nombreIncluye: ['ensaladera', 'frasco', 'bandeja de mozo'] },
  },
  {
    slug: 'alquiler-de-tablones-santa-fe',
    title: 'Alquiler de tablones, caballetes y enseres en Santa Fe | EJ',
    description:
      'Alquiler de tablones de madera de 220 x 60 cm con caballetes y otros enseres para tus mesas de fiesta en Santa Fe. Consultá por WhatsApp.',
    h1: 'Alquiler de tablones y caballetes en Santa Fe',
    nombreCorto: 'Tablones',
    actualizado: '2026-11-06',
    intro:
      'Para armar mesas largas de banquete, alquilamos tablones de madera con caballetes de hierro. Son firmes, se arman rápido y se visten con nuestra mantelería para que la mesa quede lista para servir.',
    incluye: [
      // TODO(Tomás): confirmar medida (220 x 60 cm) y material antes de publicar.
      'Tablones de madera de 220 x 60 cm.',
      'Caballetes de hierro para apoyar cada tablón de forma segura.',
      'Mantelería blanca o negra para vestir las mesas, si la sumás al pedido.',
    ],
    referencia: [
      // TODO(Tomás): confirmar la referencia de 10 personas por tablón.
      'Como referencia, en cada tablón se sientan alrededor de 10 personas. Con la cantidad de invitados te calculamos cuántos tablones necesitás.',
      'Las cantidades están sujetas a disponibilidad para la fecha de tu evento.',
    ],
    entrega: ENTREGA_COMUN,
    preguntas: [
      {
        question: '¿Cuántos tablones necesito para mi evento?',
        answer:
          'Depende de la cantidad de invitados y de cómo quieras armar las mesas. Pasanos el número de personas por WhatsApp y te sugerimos la cantidad.',
      },
      {
        question: '¿Los caballetes se piden aparte?',
        answer:
          'Los caballetes van junto con los tablones. Al cotizar te indicamos cuántos lleva tu pedido para que las mesas queden firmes.',
      },
      {
        question: '¿Tienen manteles para los tablones?',
        answer:
          'Sí, tenemos mantelería blanca y negra. La podés sumar al mismo pedido y te la llevamos junto con las mesas.',
      },
    ],
    mensajeWhatsapp:
      'Hola! Quiero consultar por el alquiler de tablones y caballetes para un evento en Santa Fe. Fecha: ... Cantidad de invitados: ...',
    filtroFotos: { nombreIncluye: ['tablon', 'caballete'] },
  },
  {
    slug: 'alquiler-de-manteleria-santa-fe',
    title: 'Alquiler de mantelería y enseres en Santa Fe | EJ',
    description:
      'Alquiler de mantelería blanca y negra, servilletas de tela y otros enseres para tu fiesta en Santa Fe. Consultá disponibilidad por WhatsApp.',
    h1: 'Alquiler de mantelería para eventos en Santa Fe',
    nombreCorto: 'Mantelería',
    actualizado: '2026-11-15',
    intro:
      'Una mesa bien vestida cambia todo el clima de un evento. Alquilamos mantelería blanca y negra y servilletas de tela, y te las llevamos listas para usar. Cuando termina la fiesta lo retiramos y lo lavamos nosotros.',
    incluye: [
      'Mantelería blanca para vestir tus mesas.',
      'Mantelería negra para vestir tus mesas.',
      'Servilletas de tela blancas y negras.',
    ],
    referencia: [
      'Elegís el color del mantel y de las servilletas, blanco o negro, según el estilo de tu evento.',
      'Podés sumar tablones, sillas y vajilla en el mismo pedido y recibirlo todo junto.',
      'Todo queda sujeto a disponibilidad para la fecha de tu evento: consultanos con tiempo.',
    ],
    tituloReferencia: 'Cómo pedirla',
    entrega: [
      'La mantelería y las servilletas llegan limpias y listas para armar la mesa.',
      'El lavado corre por nuestra cuenta: retiramos todo después del evento.',
      ...ENTREGA_COMUN,
    ],
    preguntas: [
      {
        question: '¿Con cuánta anticipación puedo reservar?',
        answer: 'Puede ser hasta un día antes de tu evento; si tenemos disponibilidad para esa fecha, se puede hacer el alquiler.',
      },
      {
        question: '¿Hay cantidad mínima para alquilar mantelería?',
        answer: 'No. Podés alquilar desde unas pocas piezas hasta lo que necesite tu evento.',
      },
      {
        question: '¿Hay contrato de alquiler?',
        answer: 'Sí. Se firma un contrato de alquiler con el detalle de lo que se entrega.',
      },
      {
        question: '¿Cómo sé si hay disponibilidad para mi fecha?',
        answer: 'La disponibilidad depende de la fecha. Escribinos por WhatsApp con el día de tu evento y te confirmamos.',
      },
    ],
    mensajeWhatsapp:
      'Hola! Quiero consultar por el alquiler de mantelería para un evento en Santa Fe. Fecha: ... Cantidad de invitados: ...',
    filtroFotos: { categorias: ['manteleria'], nombreIncluye: ['mantel', 'servilleta'] },
  },
  {
    slug: 'alquiler-de-enseres-santa-fe',
    title: 'Alquiler de enseres para fiestas en Santa Fe | EJ',
    description:
      'Alquiler de enseres en Santa Fe: sillas, tablones y caballetes, vajilla, cubiertos, copas, mantelería, fraperas y hieleras. Cotizá por WhatsApp.',
    h1: 'Alquiler de enseres para fiestas en Santa Fe',
    nombreCorto: 'Enseres',
    actualizado: '2026-12-31',
    intro:
      'Si estás buscando alquiler de enseres para una fiesta en Santa Fe, en EJ Servicios Mobiliarios tenés todo en un solo lugar: sillas, tablones con caballetes, vajilla, cubiertos, copas, mantelería, fraperas y hieleras. Te lo llevamos al lugar del evento, lo retiramos cuando termina y lavamos la vajilla y la mantelería nosotros.',
    incluye: [
      'Sillas blancas de plástico reforzado, apilables y cómodas.',
      'Tablones de madera con caballetes de hierro para mesas largas.',
      'Vajilla: plato principal, plato de postre, taza de té con platillo, tetera y azucarera.',
      'Cubiertos de acero inoxidable y copas de vino, agua y champagne.',
      'Mantelería blanca y negra y servilletas de tela.',
      'Fraperas y hieleras para mantener las bebidas frías.',
    ],
    referencia: [
      'Sirve para cumpleaños, casamientos, fiestas de 15 años, bautismos y reuniones familiares o de amigos en Santa Fe y alrededores cercanos.',
      'Podés alquilar solo lo que te falta o resolver todo el evento con un mismo pedido: no hay cantidad mínima. Todo queda sujeto a disponibilidad para tu fecha.',
    ],
    entrega: [
      'No tenés que lavar nada: retiramos la vajilla y la mantelería usadas y las lavamos en nuestras instalaciones.',
      ...ENTREGA_COMUN,
    ],
    preguntas: [
      {
        question: '¿Qué son los enseres para fiestas?',
        answer:
          'Son todos los elementos que hacen falta para recibir invitados: sillas, mesas o tablones, vajilla, cubiertos, copas y mantelería. En EJ los alquilás sin comprar nada.',
      },
      {
        question: '¿Qué enseres alquilan en Santa Fe?',
        answer:
          'Sillas, tablones y caballetes, vajilla, cubiertos, copas, mantelería, fraperas y hieleras, para cumpleaños, casamientos, fiestas de 15 años, bautismos y reuniones.',
      },
      {
        question: '¿Hay cantidad mínima para alquilar?',
        answer:
          'No. Podés pedir desde unas pocas piezas hasta lo necesario para un evento grande, según la disponibilidad de tu fecha.',
      },
      {
        question: '¿Tengo que lavar la vajilla y la mantelería?',
        answer:
          'No. Retiramos la vajilla y la mantelería usadas y las lavamos nosotros en nuestras instalaciones.',
      },
      {
        question: '¿Llevan y retiran el pedido?',
        answer:
          'Sí. El flete es opcional: lo llevamos y lo retiramos en tu domicilio, o si preferís podés retirar el pedido vos.',
      },
      {
        question: '¿Cómo pido una cotización?',
        answer:
          'Escribinos por WhatsApp con la fecha, el lugar y la cantidad de invitados, y te respondemos con la cotización.',
      },
    ],
    mensajeWhatsapp:
      'Hola! Quiero consultar por el alquiler de enseres para una fiesta en Santa Fe. Fecha: ... Cantidad de invitados: ...',
    filtroFotos: { categorias: ['mobiliario', 'vajilla', 'cubiertos', 'cristaleria', 'manteleria', 'accesorios'] },
    tituloFotos: 'Enseres que alquilamos',
    tituloReferencia: 'Para qué eventos sirve',
    sufijoAlt: 'enseres para alquilar en Santa Fe',
  },
];

export function getPaginaProducto(slug: string) {
  return paginasProducto.find((p) => p.slug === slug);
}

const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Filtra los productos del catálogo que corresponden a la página (para mostrar sus fotos reales). */
export function productoCorresponde(
  filtro: PaginaProducto['filtroFotos'],
  producto: { nombre: string; categoria: string }
) {
  const nombre = normalizar(producto.nombre);
  const categoria = normalizar(producto.categoria);
  if (filtro.categorias?.some((c) => categoria.includes(c))) return true;
  if (filtro.nombreIncluye?.some((n) => nombre.includes(n))) return true;
  return false;
}
