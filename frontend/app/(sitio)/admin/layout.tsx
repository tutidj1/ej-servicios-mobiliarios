import type { Metadata } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';

const texto = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
// Cursiva de los títulos del panel (la web pública no la descarga)
// Títulos del panel: se queda con la serif de siempre aunque la web pública use otra tipografía
const titulos = Playfair_Display({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-panel-titulos', display: 'swap' });
const acento = Playfair_Display({ subsets: ['latin'], weight: ['500'], style: ['italic'], variable: '--font-acento', display: 'swap' });

// El panel no debe aparecer en Google
export const metadata: Metadata = {
  title: { absolute: 'Panel Administrador | EJ Servicios Mobiliarios' },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${texto.variable} ${acento.variable} ${titulos.variable}`}>{children}</div>;
}
