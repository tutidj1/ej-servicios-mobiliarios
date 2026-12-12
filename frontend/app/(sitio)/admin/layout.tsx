import type { Metadata } from 'next';
import { Playfair_Display } from 'next/font/google';

// Cursiva de los títulos del panel (la web pública no la descarga)
const acento = Playfair_Display({ subsets: ['latin'], weight: ['500'], style: ['italic'], variable: '--font-acento', display: 'swap' });

// El panel no debe aparecer en Google
export const metadata: Metadata = {
  title: { absolute: 'Panel Administrador | EJ Servicios Mobiliarios' },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={acento.variable}>{children}</div>;
}
