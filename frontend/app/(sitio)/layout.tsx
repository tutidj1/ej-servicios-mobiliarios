import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Barlow } from 'next/font/google';
import '../globals.css';
import Script from 'next/script';
import MedirWhatsapp from '@/components/MedirWhatsapp';
import ScrollSuave from "@/components/ScrollSuave";
import { HOME_DESCRIPTION, HOME_TITLE, OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

// Títulos: estilo condensado y en mayúsculas, parecido al de las marcas deportivas (variable histórica: --font-playfair)
const playfair = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
  display: 'swap',
});

// Texto: grotesca de proporciones tipo DIN, limpia y legible (variable histórica: --font-manrope)
const manrope = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: HOME_TITLE,
    // Cada página interna define su title completo (ya incluye "| EJ")
    template: '%s',
  },
  description: HOME_DESCRIPTION,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  applicationName: SITE_NAME,
  category: 'Alquiler de mobiliario para eventos',
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: '/' },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'es_AR',
    type: 'website',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  other: {
    'geo.region': 'AR-S',
    'geo.placename': 'Santa Fe',
  },
  verification: {
    google: 'CMsLwNqSSmUmIA3ociGTo_0Hwe17FYd7jbxsa1to9w0',
  },
};

export const viewport: Viewport = {
  themeColor: '#F5F1EA',
  width: 'device-width',
  initialScale: 1,
  // En Android el teclado achica la página en vez de taparla: los campos y botones quedan a la vista
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1152161817444763';

  return (
    <html lang="es-AR" className={`${playfair.variable} ${manrope.variable} tipo-ej scroll-smooth`}>
      <head>
        <link rel="preconnect" href="https://zwojxvbckhhzxhdlblfr.supabase.co" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://connect.facebook.net" crossOrigin="anonymous" />
        <Script
          id="fb-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${pixelId}');
              fbq('track', 'PageView');
            `,
          }}
        />
      </head>
      <body className="antialiased min-h-screen bg-crema-base text-negro-carbon font-manrope">
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
        {children}
        <MedirWhatsapp />
        <ScrollSuave />
      </body>
    </html>
  );
}
