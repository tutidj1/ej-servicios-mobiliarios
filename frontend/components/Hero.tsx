'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import Image from 'next/image';
import Button from './ui/Button';
import type { Banner } from '@/lib/banners';

interface HeroProps {
  banner: Banner;
  onOpenCotizar: () => void;
}

export default function Hero({ banner, onOpenCotizar }: HeroProps) {
  const handleScrollToCatalogo = () => {
    const target = document.querySelector('#catalogo');
    if (target) {
      const lenis = (window as unknown as { __lenis?: { scrollTo: (el: Element, o?: object) => void } }).__lenis;
      if (lenis) lenis.scrollTo(target, { offset: -70 });
      else target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="inicio" className="relative h-screen min-h-[600px] w-full flex items-center justify-center overflow-hidden bg-negro-carbon text-crema-base">
      {/* Background Image with Fallback gradient */}
      <div className="absolute inset-0 select-none pointer-events-none bg-[#1E2C22]">
        <Image
          src={banner.imagen_url}
          alt={banner.alt}
          fill
          priority
          sizes="100vw"
          className="object-cover"
          quality={75}
        />
        {/* Overlay elegante de contraste */}
        <div className="absolute inset-0 bg-black/45 backdrop-brightness-[0.8]" />
      </div>

      {/* Hero Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center flex flex-col items-center">
        {/* Pre-título animado */}
        <motion.span
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="font-manrope text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-acento-amarillo mb-6 block"
        >
          Alquiler de Mobiliario y Enseres para Eventos · Santa Fe
        </motion.span>

        {/* Título Principal */}
        {/* Visible desde el HTML inicial (initial={false}): es el elemento más grande de la pantalla en celular
            y si arranca invisible hasta que carga el JavaScript el LCP se va a varios segundos. */}
        <motion.h1
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          className="font-playfair text-5xl sm:text-7xl md:text-8xl font-bold tracking-tight text-blanco-puro mb-6 leading-[1.1]"
        >
          {banner.titulo}
          <span className="sr-only"> — alquiler de enseres, sillas, tablones, vajilla y mantelería para fiestas y eventos en Santa Fe</span>
        </motion.h1>

        {/* Subtítulo descriptivo */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="font-manrope text-base sm:text-lg md:text-xl text-crema-base/90 max-w-2xl mb-6 leading-relaxed"
        >
          {banner.subtitulo}
        </motion.p>

        {/* Social proof compact banner */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.38 }}
          className="flex items-center gap-2 bg-blanco-puro/10 backdrop-blur-sm border border-blanco-puro/20 px-4 py-2.5 mb-8"
        >
          <span className="text-acento-amarillo text-base font-bold">✦</span>
          <p className="font-manrope text-xs sm:text-sm text-crema-base/95 font-semibold">
            + de 40 eventos equipados en Santa Fe Ciudad. Puntualidad e higiene garantizada.
          </p>
        </motion.div>

        {/* Botones de acción */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.45 }}
          className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto items-center"
        >
          <Button variant="yellow" size="lg" onClick={onOpenCotizar} className="w-full sm:w-auto font-bold border-2 border-acento-amarillo">
            Cotizar mi evento
          </Button>
          <Button variant="outline" size="lg" onClick={handleScrollToCatalogo} className="w-full sm:w-auto font-bold border-2">
            Ver catálogo
          </Button>
        </motion.div>
      </div>

      {/* Floating Indicator */}
      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
        className="absolute bottom-8 z-10 cursor-pointer flex flex-col items-center gap-1.5"
        onClick={handleScrollToCatalogo}
      >
        <span className="font-manrope text-[10px] uppercase tracking-[0.3em] font-semibold opacity-70">
          Descubrir más
        </span>
        <ChevronDown size={18} className="opacity-70" />
      </motion.div>
    </section>
  );
}

