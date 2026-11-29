import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';
import './graph.css';

// Manrope (SIL Open Font License, see fonts/OFL.txt), served from this app: no request to a font service.
const manrope = localFont({
  src: './fonts/manrope-latin.woff2', weight: '200 800', display: 'swap', variable: '--font-manrope',
});

export const metadata = { title: 'Bóveda Sin Fronteras' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}
