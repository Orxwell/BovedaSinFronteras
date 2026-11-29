import type { ReactNode } from 'react';
import './globals.css';
import './graph.css';

export const metadata = { title: 'Bóveda Sin Fronteras' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
