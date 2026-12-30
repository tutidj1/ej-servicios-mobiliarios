'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { faqs as faqsHome } from '@/lib/faq';

type Pregunta = { question: string; answer: string };

const FAQ: React.FC<{ preguntas?: Pregunta[] }> = ({ preguntas }) => {
  const faqs = preguntas ?? faqsHome;
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section className="bg-crema-base py-24 border-b border-gris-borde">
      <div className="max-w-3xl mx-auto px-6">

        {/* Header */}
        <div className="text-center mb-16">
          <span className="font-manrope text-xs font-bold uppercase tracking-[0.2em] text-gris-suave mb-4 block">
            Preguntas frecuentes
          </span>
          <h2 className="font-playfair text-4xl sm:text-5xl font-bold text-negro-carbon mb-4">
            Todo lo que necesitás saber
          </h2>
          <p className="font-manrope text-sm leading-relaxed text-gris-suave">
            Respondemos las dudas más comunes para que puedas organizar tu evento con total tranquilidad.
          </p>
        </div>

        {/* Accordion */}
        <div className="divide-y divide-gris-borde border-t border-gris-borde">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={index} className="py-1">
                <button
                  id={`faq-btn-${index}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${index}`}
                  onClick={() => toggle(index)}
                  className="w-full flex items-center justify-between py-5 text-left gap-4 group focus:outline-none"
                >
                  <span
                    className={`font-manrope text-sm font-semibold leading-snug transition-colors duration-200 ${
                      isOpen ? 'text-negro-carbon' : 'text-negro-carbon/80 group-hover:text-negro-carbon'
                    }`}
                  >
                    {faq.question}
                  </span>
                  <div
                    className={`flex-shrink-0 w-6 h-6 flex items-center justify-center border border-gris-borde text-negro-carbon transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  >
                    <ChevronDown size={14} strokeWidth={2.5} />
                  </div>
                </button>

                {/* La respuesta siempre está en el HTML (Google la lee aunque el acordeón esté cerrado);
                    solo se pliega visualmente. Se abre y se cierra de golpe (el alto no se anima: animarlo recalcula toda la página
                    en cada cuadro y en el celular se trababa) y el texto aparece con un fundido corto. */}
                <div
                  id={`faq-panel-${index}`}
                  role="region"
                  aria-labelledby={`faq-btn-${index}`}
                  className={`grid ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                >
                  <div className={`overflow-hidden transition-opacity duration-200 ${isOpen ? 'opacity-100' : 'opacity-0'}`} aria-hidden={!isOpen}>
                    <p className="font-manrope text-sm text-gris-suave leading-relaxed pb-5 pr-10">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};

export default FAQ;
