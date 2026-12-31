'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Star, Quote } from 'lucide-react';

// Logo "G" de Google (colores oficiales)
const GoogleG: React.FC<{ size?: number; className?: string }> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" className={className} role="img" aria-label="Google">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const Resenas: React.FC = () => {
  // Opiniones reales de la ficha de Google (EJ Servicios Mobiliarios). Texto tal cual lo escribió cada cliente.
  const reviews = [
    { text: 'Muy bueno salón del galeón. También vajillas y enseres.', author: 'N.G.B servicio gastronomíco' },
    { text: 'Excelente servicio! Me simplificaron el evento, puntualidad y atención muy cálida! Gracias', author: 'Nicolás Darío Quintana' },
    { text: 'Contratamos el servicio para nuestra despedida de año. El nivel de atención y detalle a destacar. Super recomendable ♥', author: 'RRHH SIE Ingeniería' },
    { text: 'Muy buen servicio, atención y calidad de las cosas, recomendable.', author: 'Kevin Fernandez' },
    { text: 'Muy buen serviciooooo!', author: 'Ignacio Quintana' },
  ];
  const URL_GOOGLE = 'https://www.google.com/maps/place/?q=place_id:ChIJ-7tp3vTB2m8Rx5uJvvuhc18';
  const URL_DEJAR_RESENA = 'https://search.google.com/local/writereview?placeid=ChIJ-7tp3vTB2m8Rx5uJvvuhc18';

  return (
    <section className="bg-blanco-puro py-24 border-b border-gris-borde">
      <div className="max-w-7xl mx-auto px-6">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="font-manrope text-xs font-bold uppercase tracking-[0.2em] text-gris-suave mb-4 block">
            Opiniones en Google
          </span>
          <h2 className="font-playfair text-4xl sm:text-5xl font-bold text-negro-carbon mb-6">
            Lo que dicen nuestros clientes
          </h2>
          <p className="font-manrope text-sm leading-relaxed text-gris-suave mb-8">
            Opiniones reales de quienes nos eligieron, tal cual las publicaron en Google.
          </p>
          {/* Sello de Google: enlaza a la ficha real */}
          <a
            href={URL_GOOGLE}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Ver la ficha de EJ Servicios Mobiliarios en Google: 5,0 de 5, 7 opiniones"
            className="inline-flex items-center gap-3 rounded-full border border-gris-borde bg-blanco-puro px-5 py-2.5 shadow-sm transition-shadow hover:shadow-md"
          >
            <GoogleG size={22} />
            <span className="font-manrope text-sm font-semibold text-negro-carbon">5,0</span>
            <span className="flex items-center gap-0.5 text-[#FBBC05]">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={14} fill="currentColor" className="stroke-none" />
              ))}
            </span>
            <span className="font-manrope text-xs text-gris-suave">7 opiniones en Google</span>
          </a>
        </div>

        {/* Reviews Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {reviews.map((review, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="bg-crema-base/20 border border-gris-borde p-8 flex flex-col justify-between items-start text-left hover:shadow-sm transition-all duration-300 relative"
            >
              <div>
                {/* Quote icon */}
                <Quote size={28} className="text-acento-amarillo mb-4 fill-current" />
                {/* 5 Stars */}
                <div className="flex items-center gap-1 mb-5 text-negro-carbon">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} fill="currentColor" className="stroke-none" />
                  ))}
                </div>
                {/* Text */}
                <p className="font-playfair italic text-base sm:text-lg leading-relaxed text-negro-carbon mb-8">
                  "{review.text}"
                </p>
              </div>

              {/* Author Footer */}
              <div className="border-t border-gris-borde/70 pt-4 w-full flex items-center justify-between gap-3">
                <div>
                  <span className="font-manrope text-sm font-bold text-negro-carbon block">
                    {review.author}
                  </span>
                  <span className="font-manrope text-[10px] text-gris-suave uppercase tracking-wider block mt-0.5">
                    Opinión en Google
                  </span>
                </div>
                <GoogleG size={24} className="shrink-0" />
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-5 text-center">
          <a
            href={URL_DEJAR_RESENA}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block bg-negro-carbon px-8 py-4 font-manrope text-xs font-bold uppercase tracking-[0.2em] text-blanco-puro transition-colors hover:bg-negro-carbon/85"
          >
            Dejá tu opinión en Google
          </a>
          <a
            href={URL_GOOGLE}
            target="_blank"
            rel="noopener noreferrer"
            className="font-manrope text-xs font-bold uppercase tracking-[0.2em] text-negro-carbon underline underline-offset-4 hover:text-gris-suave"
          >
            Ver todas las opiniones en Google
          </a>
        </div>

      </div>
    </section>
  );
};

export default Resenas;
