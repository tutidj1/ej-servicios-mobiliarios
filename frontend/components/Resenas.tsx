'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Star, Quote } from 'lucide-react';

const Resenas: React.FC = () => {
  // Opiniones reales de la ficha de Google (EJ Servicio Mobiliario). Texto tal cual lo escribió cada cliente.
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
          <p className="font-manrope text-sm leading-relaxed text-gris-suave">
            Opiniones reales de quienes nos eligieron, tal cual las publicaron en Google.
          </p>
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
              <div className="border-t border-gris-borde/70 pt-4 w-full">
                <span className="font-manrope text-sm font-bold text-negro-carbon block">
                  {review.author}
                </span>
                <span className="font-manrope text-[10px] text-gris-suave uppercase tracking-wider block mt-0.5">
                  Opinión en Google
                </span>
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
